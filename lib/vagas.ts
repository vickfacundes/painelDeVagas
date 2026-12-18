import { all, get, json, newId, now, run, tx } from "./db";
import { getSearchConfig, getWeights } from "./config";
import { analisar, detectarNivel, type Analise } from "./analise";
import { loadPerfil, type Perfil } from "./perfil";
import { computeSignals, preferenceAdjustment, type JobFeatures, type Signal } from "./sinais";
import { dominiosIn } from "./taxonomia";
import { norm, tituloBase, urlKey } from "./texto";
import type { Application, Job, Priority, Stage, Verdict, WorkModel } from "./tipos";

// ── inserção (com deduplicação) ───────────────────────────────
export type NewJob = {
  source: Job["source"]; external_id?: string | null; url: string; title: string; level?: string; company: string; location: string;
  work_model: WorkModel; description: string; salary: string; posted_text?: string; applicant_info?: string; details_loaded?: number; meta?: object;
};

/**
 * Mesma vaga = mesmo link normalizado OU mesmo título + empresa + local
 * OU mesma empresa + mesmo título sem o sufixo de cidade + mesma descrição (vaga publicada uma vez por cidade).
 */
export function findDuplicate(j: Pick<NewJob, "url" | "title" | "company" | "location"> & { description?: string; source?: NewJob["source"] }): string | null {
  const key = urlKey(j.url);
  if (key) {
    const r = get<{ id: string }>("SELECT id FROM jobs WHERE url_key = ?", key);
    if (r) return r.id;
  }
  if (!j.company.trim()) return null;
  const sig = `${norm(j.title)}|${norm(j.company)}|${norm(j.location)}`;
  const same = all<{ id: string; title: string; company: string; location: string }>("SELECT id, title, company, location FROM jobs WHERE lower(company) = lower(?)", j.company.trim());
  const hit = same.find((r) => `${norm(r.title)}|${norm(r.company)}|${norm(r.location)}` === sig);
  if (hit) return hit.id;
  // mesma vaga achada por outra fonte de busca (LinkedIn × Gupy × InHire): o local vem escrito diferente ("Brazil" × "Brasil")
  if (j.source && j.source !== "manual") {
    const base = norm(tituloBase(j.title));
    const outra = all<{ id: string; title: string; source: string }>("SELECT id, title, source FROM jobs WHERE lower(company) = lower(?) AND source NOT IN (?, 'manual')", j.company.trim(), j.source);
    const h = outra.find((r) => norm(tituloBase(r.title)) === base);
    if (h) return h.id;
  }
  const desc = norm(j.description ?? "");
  if (desc.length < 200) return null;
  // mesma vaga publicada em duas fontes com o nome da empresa escrito diferente ("Empresa" × "Empresa/Marca/Grupo"):
  // mesmo título-base e o mesmo começo de descrição
  if (j.source && j.source !== "manual") {
    const base0 = norm(tituloBase(j.title));
    const inicio = desc.slice(0, 300);
    const parecidas = all<{ id: string; title: string; description: string }>("SELECT id, title, description FROM jobs WHERE source != 'manual' AND length(description) >= 200");
    const h = parecidas.find((r) => norm(tituloBase(r.title)) === base0 && norm(r.description).slice(0, 300) === inicio);
    if (h) return h.id;
  }
  const base = norm(tituloBase(j.title));
  const rows = all<{ id: string; title: string; description: string }>("SELECT id, title, description FROM jobs WHERE lower(company) = lower(?)", j.company.trim());
  return rows.find((r) => norm(tituloBase(r.title)) === base && norm(r.description) === desc)?.id ?? null;
}

/** Já existe vaga da mesma empresa com o mesmo título-base que também veio com sufixo de cidade? (economiza aberturas no LinkedIn) */
export function existeVariacaoPorCidade(title: string, company: string): boolean {
  const base = tituloBase(title);
  if (!company.trim() || base === title.trim()) return false;
  const rows = all<{ title: string }>("SELECT title FROM jobs WHERE lower(company) = lower(?)", company.trim());
  return rows.some((r) => tituloBase(r.title) !== r.title.trim() && norm(tituloBase(r.title)) === norm(base));
}

export function insertJob(j: NewJob): { id: string; created: boolean } {
  const dup = findDuplicate(j);
  const ts = now();
  if (dup) {
    run("UPDATE jobs SET last_seen_at = ? WHERE id = ?", ts, dup);
    return { id: dup, created: false };
  }
  const id = newId();
  run(
    `INSERT INTO jobs (id, source, external_id, url, url_key, title, level, company, location, work_model, description, salary, posted_text, applicant_info, details_loaded, meta, found_at, last_seen_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    id, j.source, j.external_id ?? null, j.url.trim(), urlKey(j.url), j.title.trim(), j.level ?? detectarNivel(j.title, j.description), j.company.trim(), j.location.trim(),
    j.work_model, j.description.trim(), j.salary.trim(), j.posted_text ?? "", j.applicant_info ?? "", j.details_loaded ?? (j.description.trim() ? 1 : 0), JSON.stringify(j.meta ?? {}), ts, ts, ts,
  );
  return { id, created: true };
}

export type JobEdit = Partial<Pick<Job, "title" | "level" | "company" | "location" | "work_model" | "url" | "salary" | "description">>;
export function updateJob(id: string, p: JobEdit) {
  const keys = Object.keys(p) as (keyof JobEdit)[];
  if (!keys.length) return;
  const extra = ("url" in p ? ", url_key = ?" : "") + ("description" in p ? ", details_loaded = ?" : "");
  const vals = keys.map((k) => String(p[k] ?? "").trim());
  if ("url" in p) {
    const key = urlKey(p.url ?? "");
    const other = key ? get<{ id: string }>("SELECT id FROM jobs WHERE url_key = ? AND id <> ?", key, id) : undefined;
    if (other) throw new Error("Já existe outra vaga com esse link.");
    vals.push(key as string);
  }
  if ("description" in p) vals.push(p.description?.trim() ? "1" : "0");
  run(`UPDATE jobs SET ${keys.map((k) => `${k} = ?`).join(", ")}${extra}, updated_at = ? WHERE id = ?`, ...(vals as (string | null)[]), now(), id);
}

// ── leitura com análise ───────────────────────────────────────
export type JobView = Job & { verdict: Verdict | null; reason: string; app: Application | null; analise: Analise | null };

type Ctx = { perfil: Perfil | null; signals: Signal[] };

const featuresFor = (j: Job): JobFeatures => ({
  title: j.title, company: j.company, work_model: j.work_model, level: j.level,
  dominios: dominiosIn(norm(`${j.title} ${j.company} ${j.description}`)), has_salary: !!j.salary.trim(),
});

export function feedbackRows() {
  return all<Job & { verdict: Verdict; reason: string; fb_at: string }>("SELECT j.*, f.verdict, f.reason, f.created_at AS fb_at FROM feedback f JOIN jobs j ON j.id = f.job_id ORDER BY f.created_at DESC");
}

export function signals(): Signal[] {
  return computeSignals(feedbackRows().map((r) => ({ ...featuresFor(r), verdict: r.verdict })));
}

function ctx(): Ctx {
  return { perfil: loadPerfil(), signals: signals() };
}

function view(j: Job & { verdict: Verdict | null; reason: string | null }, apps: Map<string, Application>, c: Ctx, cfg = getSearchConfig(), w = getWeights()): JobView {
  const analise = c.perfil ? analisar(j, c.perfil, cfg, w, preferenceAdjustment(featuresFor(j), c.signals)) : null;
  return { ...j, reason: j.reason ?? "", app: apps.get(j.id) ?? null, analise };
}

const BASE_SELECT = "SELECT j.*, f.verdict, f.reason FROM jobs j LEFT JOIN feedback f ON f.job_id = j.id";

export function listJobs(): JobView[] {
  const c = ctx();
  const cfg = getSearchConfig();
  const w = getWeights();
  const apps = new Map(all<Application>("SELECT * FROM applications").map((a) => [a.job_id, a]));
  return all<Job & { verdict: Verdict | null; reason: string | null }>(`${BASE_SELECT} ORDER BY j.found_at DESC`).map((j) => view(j, apps, c, cfg, w));
}

export function getJob(id: string): JobView | null {
  const j = get<Job & { verdict: Verdict | null; reason: string | null }>(`${BASE_SELECT} WHERE j.id = ?`, id);
  if (!j) return null;
  const app = get<Application>("SELECT * FROM applications WHERE job_id = ?", id);
  return view(j, new Map(app ? [[id, app]] : []), ctx());
}

export const jobMeta = (j: Job) => json<{ insight?: string; badges?: string[]; query?: string }>(j.meta, {});

// ── feedback ──────────────────────────────────────────────────
export function setFeedback(jobId: string, verdict: Verdict | null, reason = "") {
  if (!verdict) run("DELETE FROM feedback WHERE job_id = ?", jobId);
  else run("INSERT INTO feedback (job_id, verdict, reason, created_at) VALUES (?,?,?,?) ON CONFLICT(job_id) DO UPDATE SET verdict = excluded.verdict, reason = excluded.reason, created_at = excluded.created_at", jobId, verdict, reason.trim().slice(0, 300), now());
}

// ── candidaturas ──────────────────────────────────────────────
function history(jobId: string, from: Stage | null, to: Stage) {
  if (from !== to) run("INSERT INTO stage_history (job_id, from_stage, to_stage, at) VALUES (?,?,?,?)", jobId, from, to, now());
}

export function startPreparing(jobId: string) {
  const ts = now();
  const ex = get<Application>("SELECT * FROM applications WHERE job_id = ?", jobId);
  if (ex) return;
  run("INSERT INTO applications (job_id, stage, created_at, updated_at) VALUES (?, 'preparando', ?, ?)", jobId, ts, ts);
  history(jobId, null, "preparando");
}

/** Você confirmou que enviou a candidatura (o app nunca envia nada). */
export function markSent(jobId: string, appliedAt: string) {
  tx(() => {
    startPreparing(jobId);
    const a = get<Application>("SELECT * FROM applications WHERE job_id = ?", jobId)!;
    run("UPDATE applications SET stage = 'enviada', applied_at = ?, updated_at = ? WHERE job_id = ?", appliedAt, now(), jobId);
    history(jobId, a.stage, "enviada");
  });
}

export function moveStage(jobId: string, stage: Stage) {
  const a = get<Application>("SELECT * FROM applications WHERE job_id = ?", jobId);
  if (!a) throw new Error("Candidatura não encontrada.");
  tx(() => {
    run("UPDATE applications SET stage = ?, applied_at = COALESCE(applied_at, CASE WHEN ? <> 'preparando' THEN ? END), updated_at = ? WHERE job_id = ?", stage, stage, now(), now(), jobId);
    history(jobId, a.stage, stage);
  });
}

export type AppEdit = Partial<Pick<Application, "priority" | "applied_at" | "next_action" | "next_action_at" | "deadline_at" | "notes">>;
export function updateApplication(jobId: string, p: AppEdit) {
  const keys = Object.keys(p) as (keyof AppEdit)[];
  if (!keys.length) return;
  run(`UPDATE applications SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE job_id = ?`, ...keys.map((k) => (p[k] === "" && k.endsWith("_at") ? null : (p[k] as string | null))), now(), jobId);
}

export function removeApplication(jobId: string) {
  run("DELETE FROM applications WHERE job_id = ?", jobId);
}

/** Candidatura feita por fora do app (ex.: site da empresa). Cria a vaga como "manual". */
export function registerManual(j: Omit<NewJob, "source">, a: { stage: Stage; priority: Priority; applied_at: string | null } & AppEdit) {
  return tx(() => {
    const { id, created } = insertJob({ ...j, source: "manual" });
    const ex = get<Application>("SELECT * FROM applications WHERE job_id = ?", id);
    if (ex) throw new Error("Essa vaga já está no seu acompanhamento.");
    const ts = now();
    run("INSERT INTO applications (job_id, stage, priority, applied_at, registered_manually, created_at, updated_at) VALUES (?,?,?,?,?,?,?)", id, a.stage, a.priority, a.applied_at, created ? 1 : 0, ts, ts);
    history(id, null, a.stage);
    const { stage: _s, priority: _p, applied_at: _a, ...rest } = a;
    updateApplication(id, rest);
    return id;
  });
}

// ── materiais da candidatura ──────────────────────────────────
export type Sugestao = { tipo: "destacar" | "ordem" | "lacuna" | "termo" | "aviso"; texto: string };
export type Materials = { job_id: string; suggestions: Sugestao[]; resume: string; message: string; origin: "modelo" | "claude"; generated_at: string | null; edited_at: string | null };

export function getMaterials(jobId: string): Materials | null {
  const r = get<Omit<Materials, "suggestions"> & { suggestions: string }>("SELECT * FROM materials WHERE job_id = ?", jobId);
  return r ? { ...r, suggestions: json<Sugestao[]>(r.suggestions, []) } : null;
}

export function saveGenerated(jobId: string, m: Pick<Materials, "suggestions" | "resume" | "message" | "origin">) {
  run(
    `INSERT INTO materials (job_id, suggestions, resume, message, origin, generated_at, edited_at) VALUES (?,?,?,?,?,?,NULL)
     ON CONFLICT(job_id) DO UPDATE SET suggestions = excluded.suggestions, resume = excluded.resume, message = excluded.message, origin = excluded.origin, generated_at = excluded.generated_at, edited_at = NULL`,
    jobId, JSON.stringify(m.suggestions), m.resume, m.message, m.origin, now(),
  );
}

export function saveEdited(jobId: string, p: { resume?: string; message?: string }) {
  if (p.resume !== undefined) run("UPDATE materials SET resume = ?, edited_at = ? WHERE job_id = ?", p.resume, now(), jobId);
  if (p.message !== undefined) run("UPDATE materials SET message = ?, edited_at = ? WHERE job_id = ?", p.message, now(), jobId);
}
