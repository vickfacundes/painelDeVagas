import type { SearchConfig } from "../config";
import type { WorkModel } from "../tipos";
import { norm as normalizeText } from "../texto";
import { detectarNivel } from "../analise";

/** Funções puras (testáveis) que transformam a configuração em consultas e as respostas do MCP em vagas. */

export type LinkedInQuery = {
  keywords: string;
  location?: string;
  work_type: "remote" | "on_site,hybrid";
  mode: "remote" | "onsite";
};

export function buildQueries(cfg: SearchConfig): LinkedInQuery[] {
  const out: LinkedInQuery[] = [];
  for (const keywords of cfg.titles) {
    if (cfg.remote_enabled) {
      const locs = cfg.remote_locations.length ? cfg.remote_locations : [""];
      for (const l of locs) out.push({ keywords, location: l || undefined, work_type: "remote", mode: "remote" });
    }
    if (cfg.onsite_enabled) for (const l of cfg.onsite_locations) out.push({ keywords, location: l, work_type: "on_site,hybrid", mode: "onsite" });
  }
  return out;
}

/**
 * O LinkedIn redireciona /jobs/search/ para /jobs/search-results/ (busca com IA), que descarta
 * location, f_WT, f_E e f_TPR. O que ele respeita é o texto da busca: por isso local e formato
 * vão também nas palavras-chave ("UX Designer remote", "UX Designer in Curitiba").
 * Os parâmetros continuam sendo enviados, caso o LinkedIn volte a aceitá-los.
 */
export function searchKeywords(q: LinkedInQuery): string {
  const loc = q.location?.trim() ?? "";
  if (q.mode === "remote") return /^(worldwide|mundo|global|anywhere)$/i.test(loc) || !loc ? `${q.keywords} remote` : `${q.keywords} remote in ${loc}`;
  const city = loc.split(",")[0].trim();
  return city ? `${q.keywords} in ${city}` : q.keywords;
}

const JANELA_DIAS: Record<SearchConfig["date_posted"], number> = { past_24_hours: 1, past_week: 7, past_month: 31 };

/** Idade aproximada em dias a partir de "3 days ago", "2 weeks ago", "Reposted 1 month ago"… null se não der para saber. */
export function idadeEmDias(posted: string): number | null {
  const m = posted.toLowerCase().match(/(\d+)\s*(minute|hour|day|week|month|year)s?\s+ago/);
  if (!m) return null;
  const n = Number(m[1]);
  return { minute: 0, hour: 0, day: n, week: n * 7, month: n * 30, year: n * 365 }[m[2] as "day"] ?? null;
}

/** O filtro de data do LinkedIn não é mais aplicado; a janela das Preferências é conferida aqui. */
export function foraDaJanela(posted: string, cfg: SearchConfig): boolean {
  const d = idadeEmDias(posted);
  return d !== null && d > JANELA_DIAS[cfg.date_posted];
}

export function searchArgs(q: LinkedInQuery, cfg: SearchConfig) {
  return {
    keywords: searchKeywords(q),
    ...(q.location ? { location: q.location } : {}),
    max_pages: Math.max(1, Math.min(10, cfg.max_pages)),
    date_posted: cfg.date_posted,
    experience_level: cfg.experience_levels.join(",") || undefined,
    work_type: q.work_type,
    sort_by: "date",
  };
}

export type SearchEntry = { job_id: string; title: string; company: string; location: string; insight: string; metadata: string };

type SearchResponse = { url?: string; job_ids?: string[]; sections?: Record<string, { jobs?: Partial<Record<keyof SearchEntry | "job_url", string | null>>[] }> };

/** Junta as entradas de todas as páginas; ids sem entrada parseada viram entradas mínimas. */
export function collectSearchEntries(res: SearchResponse): SearchEntry[] {
  const byId = new Map<string, SearchEntry>();
  for (const page of Object.values(res.sections ?? {})) {
    for (const j of page?.jobs ?? []) {
      const jid = String(j.job_id ?? j.job_url?.match(/view\/(\d+)/)?.[1] ?? "").trim();
      if (!/^\d+$/.test(jid) || byId.has(jid)) continue;
      byId.set(jid, { job_id: jid, title: j.title?.trim() ?? "", company: j.company?.trim() ?? "", location: j.location?.trim() ?? "", insight: j.insight?.trim() ?? "", metadata: j.metadata?.trim() ?? "" });
    }
  }
  for (const raw of res.job_ids ?? []) {
    const jid = String(raw).trim();
    if (/^\d+$/.test(jid) && !byId.has(jid)) byId.set(jid, { job_id: jid, title: "", company: "", location: "", insight: "", metadata: "" });
  }
  return [...byId.values()];
}

export const linkedInJobUrl = (jobId: string) => `https://www.linkedin.com/jobs/view/${jobId}/`;

/** Motivo para ignorar a vaga, ou null. Títulos vazios passam (decide-se depois dos detalhes). */
export function skipReason(title: string, cfg: SearchConfig): string | null {
  if (!title) return null;
  const t = ` ${normalizeText(title).replace(/[^a-z0-9/ ]+/g, " ")} `;
  for (const term of cfg.exclude_title_terms) {
    const n = normalizeText(term).trim();
    if (n && t.includes(` ${n} `)) return `termo excluído: ${term}`;
  }
  const wanted = cfg.titles.map((x) => normalizeText(x).replace(/[^a-z0-9/ ]+/g, " ").trim()).filter(Boolean);
  const loose = /\b(product design|designer de produto|ux|ui designer|product engineer|design de produto)\b/.test(t);
  if (!loose && !wanted.some((w) => t.includes(w))) return "título fora dos cargos pesquisados";
  return null;
}

export type JobPostingDetail = {
  title?: string; company?: string; location?: string; posted_time?: string; applicant_info?: string;
  work_type?: string[]; description?: string; job_id?: string;
};

export function workModelFrom(badges: string[], location: string, q: LinkedInQuery | null): WorkModel {
  const s = [...badges, location].join(" ");
  if (/\bremote\b|remoto/i.test(s)) return "remote";
  if (/hybrid|híbrido|hibrido/i.test(s)) return "hybrid";
  if (/on-?site|presencial/i.test(s)) return "onsite";
  // o LinkedIn ignora o filtro de formato hoje: sem indicação na vaga, fica "não informado"
  void q;
  return "";
}

/** Converte busca + detalhes em uma vaga. Nada é inventado: campos ausentes ficam vazios. */
export function toJob(entry: SearchEntry, detail: JobPostingDetail | null, q: LinkedInQuery | null) {
  const title = detail?.title?.trim() || entry.title;
  const location = detail?.location?.trim() || entry.location;
  const badges = detail?.work_type ?? [];
  const description = detail?.description?.trim() ?? "";
  return {
    title,
    company: detail?.company?.trim() || entry.company,
    location,
    work_model: workModelFrom(badges, location, q),
    level: detectarNivel(title, description),
    description,
    posted_text: detail?.posted_time?.trim() ?? "",
    applicant_info: detail?.applicant_info?.trim() ?? "",
    details_loaded: description ? 1 : 0,
    meta: {
      insight: entry.insight,
      badges,
      query: q ? `${q.keywords}${q.location ? ` · ${q.location}` : ""} · ${q.mode === "remote" ? "remoto" : "presencial/híbrido"}` : "",
    },
  };
}
