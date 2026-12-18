import type { SearchConfig } from "../config";
import type { WorkModel } from "../tipos";
import { detectarNivel } from "../analise";
import { norm } from "../texto";
import { skipReason } from "../linkedin/parse";

/** Funções puras (testáveis) para o portal público da Gupy (portal.gupy.io). */

export type GupyJob = {
  id: number;
  name: string;
  description?: string | null;
  careerPageName?: string | null;
  type?: string | null; // vacancy_type_effective | vacancy_legal_entity | vacancy_type_internship | vacancy_type_talent_pool | …
  publishedDate?: string | null;
  applicationDeadline?: string | null;
  workplaceType?: "remote" | "hybrid" | "on-site" | null;
  city?: string | null;
  state?: string | null;
  jobUrl?: string | null;
};

/** Termos em português que a Gupy usa e que não estão nos cargos (a busca da Gupy é só pelo nome da vaga). */
const SINONIMOS = ["Product Design", "Designer de Produto", "UX/UI"];

export function gupyTerms(cfg: SearchConfig): string[] {
  const out: string[] = [];
  for (const t of [...cfg.titles, ...SINONIMOS]) if (!out.some((x) => norm(x) === norm(t))) out.push(t);
  return out;
}

export const gupySearchUrl = (term: string, offset = 0, limit = 100) =>
  `https://portal.gupy.io/api/job-search/jobs?jobName=${encodeURIComponent(term)}&limit=${limit}&offset=${offset}`;

/** Link da vaga sem o parâmetro de rastreio do portal. */
export function gupyJobUrl(j: GupyJob): string {
  const raw = (j.jobUrl ?? "").trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    u.search = "";
    return u.toString();
  } catch {
    return raw;
  }
}

const ENTIDADES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", ordm: "º", ordf: "ª", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", middot: "·", szlig: "ß" };
const ACENTO: Record<string, string> = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", uml: "\u0308", cedil: "\u0327", ring: "\u030A" };

/** &eacute; → é, &Ccedil; → Ç etc. (letra + acento combinado). */
function entidade(e: string): string | undefined {
  const m = e.match(/^([a-z])(acute|grave|circ|tilde|uml|cedil|ring)$/i);
  if (m) return (m[1] + ACENTO[m[2].toLowerCase()]).normalize("NFC");
  if (/^#x[0-9a-f]+$/i.test(e)) return String.fromCodePoint(parseInt(e.slice(2), 16));
  if (/^#\d+$/.test(e)) return String.fromCodePoint(Number(e.slice(1)));
  return ENTIDADES[e.toLowerCase()];
}

/** A descrição vem em HTML: vira texto, com quebra de linha nos blocos. */
export function gupyText(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => entidade(e) ?? m)
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function gupyWorkModel(j: GupyJob): WorkModel {
  return j.workplaceType === "remote" ? "remote" : j.workplaceType === "hybrid" ? "hybrid" : j.workplaceType === "on-site" ? "onsite" : "";
}

const TIPO: Record<string, string> = {
  vacancy_type_effective: "Efetivo (CLT)",
  vacancy_legal_entity: "PJ",
  vacancy_type_autonomous: "Autônomo",
  vacancy_type_internship: "Estágio",
  vacancy_type_talent_pool: "Banco de talentos",
};

/** Motivo para ignorar a vaga, ou null. Usa as mesmas regras de título da busca no LinkedIn. */
export function gupySkipReason(j: GupyJob, cfg: SearchConfig, agora = new Date()): string | null {
  const porTitulo = skipReason(j.name ?? "", cfg);
  if (porTitulo || !j.name?.trim()) return porTitulo ?? "sem título";
  if (j.type === "vacancy_type_internship") return "estágio";
  if (j.type === "vacancy_type_talent_pool" || /banco de talentos|banco de curr[ií]culos/i.test(j.name)) return "banco de talentos";
  if (j.applicationDeadline && Date.parse(j.applicationDeadline) < agora.getTime() - 86_400_000) return "inscrições encerradas";
  const pub = j.publishedDate ? Date.parse(j.publishedDate) : NaN;
  if (!Number.isNaN(pub) && agora.getTime() - pub > cfg.gupy_max_age_days * 86_400_000) return "publicada há muito tempo";
  const wm = gupyWorkModel(j);
  if (wm === "remote") return cfg.remote_enabled ? null : "remoto desativado";
  if (!cfg.onsite_enabled) return "presencial/híbrido desativado";
  const cidade = norm(j.city ?? "");
  const aceitas = cfg.onsite_locations.map((l) => norm(l.split(",")[0]));
  if (cidade && aceitas.includes(cidade)) return null;
  return "local fora das preferências";
}

const fmtDia = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

/** Converte a vaga da Gupy no formato do app. Nada é inventado: campos ausentes ficam vazios. */
export function gupyToJob(j: GupyJob, term: string) {
  const title = (j.name ?? "").trim();
  const description = gupyText(j.description);
  const wm = gupyWorkModel(j);
  const cidade = [j.city, j.state].map((x) => (x ?? "").trim()).filter(Boolean).join(", ");
  const location = cidade || "Brasil"; // o formato (remoto/híbrido) já aparece ao lado
  const tipo = j.type ? TIPO[j.type] : undefined;
  return {
    title,
    company: (j.careerPageName ?? "").trim(),
    location,
    work_model: wm,
    level: detectarNivel(title, description),
    description,
    posted_text: j.publishedDate ? `em ${fmtDia(j.publishedDate)}` : "",
    applicant_info: j.applicationDeadline ? `Inscrições até ${fmtDia(j.applicationDeadline)}` : "",
    details_loaded: description ? 1 : 0,
    meta: { insight: tipo ?? "", badges: tipo ? [tipo] : [], query: `Gupy · ${term}` },
  };
}
