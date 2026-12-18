import type { SearchConfig } from "../config";
import type { WorkModel } from "../tipos";
import { detectarNivel } from "../analise";
import { norm } from "../texto";
import { skipReason } from "../linkedin/parse";
import { gupyText } from "../gupy/parse";

/**
 * Funções puras (testáveis) para as páginas públicas de carreira da InHire (x.inhire.app).
 * A InHire não tem busca central: cada empresa tem a sua página, lida pela API pública com o cabeçalho X-Tenant.
 */

/** Item da lista de vagas de uma empresa (GET /job-posts/public/pages). */
export type InhireListItem = {
  jobId: string;
  displayName: string;
  status?: string | null;
  workplaceType?: "Remote" | "Hybrid" | "On-site" | string | null;
  location?: string | null; // "BR" ou "Curitiba, PR, BR"
};

/** Detalhe da vaga (GET /job-posts/public/pages/{jobId}). */
export type InhireDetail = InhireListItem & {
  tenantName?: string | null;
  description?: string | null;
  contractType?: string[] | null;
  publishedAt?: string | null;
  lastPublishedAt?: string | null;
};

export const INHIRE_API = "https://api.inhire.app";
export const inhireJobUrl = (tenant: string, jobId: string) => `https://${tenant}.inhire.app/vagas/${jobId}`;

/** Nome da empresa na InHire a partir do que a pessoa digitar: "sympla", "https://sympla.inhire.app/vagas" etc. */
export function inhireTenant(raw: string): string {
  const s = raw.trim().toLowerCase();
  const m = s.match(/^(?:https?:\/\/)?([a-z0-9-]+)\.inhire\.app/);
  return (m ? m[1] : s).replace(/[^a-z0-9-]/g, "");
}

export function inhireWorkModel(w: string | null | undefined): WorkModel {
  const s = (w ?? "").toLowerCase();
  return s === "remote" ? "remote" : s === "hybrid" ? "hybrid" : s === "on-site" || s === "onsite" ? "onsite" : "";
}

/** "Curitiba, PR, BR" → "Curitiba, PR"; "BR" → "Brasil". */
export function inhireLocation(loc: string | null | undefined): string {
  const partes = (loc ?? "").split(",").map((p) => p.trim()).filter(Boolean);
  if (partes.length && /^br$/i.test(partes[partes.length - 1])) partes.pop();
  return partes.join(", ") || "Brasil";
}

const TALENTOS = /banco de talentos|banco de curr[ií]culos|talent pool|futuros projetos/i;

/** Filtro da lista (sem abrir a vaga): título, banco de talentos, formato e local. */
export function inhireListSkipReason(j: InhireListItem, cfg: SearchConfig): string | null {
  const nome = (j.displayName ?? "").trim();
  if (!nome) return "sem título";
  if (j.status && j.status !== "published") return "não publicada";
  const porTitulo = skipReason(nome, cfg);
  if (porTitulo) return porTitulo;
  if (TALENTOS.test(nome)) return "banco de talentos";
  const wm = inhireWorkModel(j.workplaceType);
  if (wm === "remote") return cfg.remote_enabled ? null : "remoto desativado";
  if (!cfg.onsite_enabled) return "presencial/híbrido desativado";
  const cidade = norm((j.location ?? "").split(",")[0]);
  const aceitas = cfg.onsite_locations.map((l) => norm(l.split(",")[0]));
  if (cidade && aceitas.includes(cidade)) return null;
  return "local fora das preferências";
}

/** Data mais recente de publicação (a InHire guarda a primeira e a última). */
export function inhirePublicada(d: InhireDetail): string | null {
  const datas = [d.lastPublishedAt, d.publishedAt].map((x) => (x ? Date.parse(x) : NaN)).filter((n) => !Number.isNaN(n));
  return datas.length ? new Date(Math.max(...datas)).toISOString() : null;
}

/** Filtro depois de abrir a vaga: idade e banco de talentos na descrição. */
export function inhireDetailSkipReason(d: InhireDetail, cfg: SearchConfig, agora = new Date()): string | null {
  const pub = inhirePublicada(d);
  if (pub && agora.getTime() - Date.parse(pub) > cfg.inhire_max_age_days * 86_400_000) return "publicada há muito tempo";
  if (TALENTOS.test(gupyText(d.description).slice(0, 400))) return "banco de talentos";
  return null;
}

const fmtDia = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

/** Converte a vaga da InHire no formato do app. Nada é inventado: campos ausentes ficam vazios. */
export function inhireToJob(d: InhireDetail, empresa: string) {
  const title = (d.displayName ?? "").trim();
  const description = gupyText(d.description);
  const contrato = (d.contractType ?? []).filter(Boolean).join(" ou ");
  const pub = inhirePublicada(d);
  return {
    title,
    company: (d.tenantName ?? empresa ?? "").trim(),
    location: inhireLocation(d.location),
    work_model: inhireWorkModel(d.workplaceType),
    level: detectarNivel(title, description),
    description,
    posted_text: pub ? `em ${fmtDia(pub)}` : "",
    applicant_info: "",
    details_loaded: description ? 1 : 0,
    meta: { insight: contrato, badges: contrato ? [contrato] : [], query: `InHire · ${empresa}` },
  };
}
