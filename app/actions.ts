"use server";

import { inhireTenant } from "@/lib/inhire/parse";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEFAULT_SEARCH, getSearchConfig, resetSetting, saveSearchConfig, saveWeights, type SearchConfig } from "@/lib/config";
import { dateInputToIso } from "@/lib/datas";
import { checkMcp } from "@/lib/linkedin/mcp-client";
import { startSearch } from "@/lib/linkedin/search";
import { loadPerfil } from "@/lib/perfil";
import { curriculoAts, mensagem, sugestoes } from "@/lib/preparo";
import { isHttpUrl } from "@/lib/texto";
import {
  getJob, insertJob, markSent, moveStage, registerManual, removeApplication, saveEdited, saveGenerated, setFeedback,
  startPreparing, updateApplication, updateJob,
} from "@/lib/vagas";

type Result<T = undefined> = { ok: true; data?: T; aviso?: string } | { ok: false; error: string };
const done = <T,>(data?: T, aviso?: string): Result<T> => {
  revalidatePath("/", "layout");
  return { ok: true, data, aviso };
};
const fail = (e: unknown): Result<never> => ({ ok: false, error: e instanceof z.ZodError ? e.issues[0]?.message ?? "Dados inválidos." : (e as Error).message });

const Stage = z.enum(["preparando", "enviada", "primeiro_contato", "entrevista", "encerrada", "proposta"]);
const Priority = z.enum(["alta", "media", "baixa"]);
const WorkModel = z.enum(["", "remote", "hybrid", "onsite"]);
const Url = z.string().trim().max(1000).refine((v) => v === "" || isHttpUrl(v), "Link inválido (use http:// ou https://).");
const DateInput = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Data inválida.");
const JobFields = z.object({
  title: z.string().trim().min(2, "Informe o cargo.").max(200),
  level: z.string().trim().max(40),
  company: z.string().trim().max(200),
  location: z.string().trim().max(200),
  work_model: WorkModel,
  url: Url,
  salary: z.string().trim().max(200),
});
const AppFields = z.object({
  stage: Stage,
  priority: Priority,
  applied_at: DateInput,
  next_action: z.string().trim().max(300),
  next_action_at: DateInput,
  deadline_at: DateInput,
  notes: z.string().max(5000),
});

// ── busca ──────────────────────────────────────────────────────
export async function buscarAgora(): Promise<Result> {
  try {
    startSearch("manual");
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function testarConexao() {
  return checkMcp();
}

// ── vagas ─────────────────────────────────────────────────────
export async function marcarVaga(jobId: string, verdict: "relevante" | "irrelevante" | "descartada" | null, reason = ""): Promise<Result> {
  try {
    if (!getJob(jobId)) throw new Error("Vaga não encontrada.");
    setFeedback(jobId, verdict, reason);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function adicionarVaga(input: unknown): Promise<Result<{ id: string; created: boolean }>> {
  try {
    const v = JobFields.extend({ description: z.string().max(40_000) }).parse(input);
    const r = insertJob({ source: "manual", ...v, external_id: null });
    return done(r, r.created ? undefined : "Essa vaga já estava na lista — abri a existente.");
  } catch (e) {
    return fail(e);
  }
}

export async function editarVaga(jobId: string, input: unknown): Promise<Result> {
  try {
    const v = JobFields.extend({ description: z.string().max(40_000) }).partial().parse(input);
    updateJob(jobId, v);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ── preparação ────────────────────────────────────────────────
export async function prepararCandidatura(jobId: string, usarClaude: boolean): Promise<Result> {
  try {
    const job = getJob(jobId);
    const p = loadPerfil();
    if (!job) throw new Error("Vaga não encontrada.");
    if (!p) throw new Error("Não encontrei seu perfil em data/perfil.json.");
    startPreparing(jobId);
    const base = { suggestions: sugestoes(p, job, job.analise), resume: curriculoAts(p, job, job.analise), message: mensagem(p, job, job.analise) };
    if (!usarClaude) {
      saveGenerated(jobId, { ...base, origin: "modelo" });
      return done();
    }
    try {
      const { gerarComClaude } = await import("@/lib/claude");
      const c = await gerarComClaude(p, job, job.analise);
      saveGenerated(jobId, {
        suggestions: [...base.suggestions.filter((s) => s.tipo === "aviso" && !/inglês/.test(s.texto)), ...c.sugestoes],
        resume: curriculoAts(p, job, job.analise, { resumo: c.resumo || undefined, competencias: c.competencias }),
        message: c.mensagem || base.message,
        origin: "claude",
      });
      const descartes = [!c.resumo && "resumo", !c.mensagem && "mensagem"].filter(Boolean);
      return done(undefined, descartes.length ? `Descartei o ${descartes.join(" e a ")} do Claude porque citava números que não estão no seu perfil; usei a versão do modelo.` : undefined);
    } catch (e) {
      saveGenerated(jobId, { ...base, origin: "modelo" });
      return done(undefined, `Não consegui usar o Claude (${(e as Error).message}). Gerei com o modelo local.`);
    }
  } catch (e) {
    return fail(e);
  }
}

export async function salvarMateriais(jobId: string, input: unknown): Promise<Result> {
  try {
    const v = z.object({ resume: z.string().max(60_000).optional(), message: z.string().max(10_000).optional() }).parse(input);
    saveEdited(jobId, v);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ── candidaturas ──────────────────────────────────────────────
export async function marcarEnviada(jobId: string, data: string): Promise<Result> {
  try {
    const d = DateInput.parse(data);
    if (!getJob(jobId)) throw new Error("Vaga não encontrada.");
    markSent(jobId, dateInputToIso(d) ?? new Date().toISOString());
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function moverEtapa(jobId: string, stage: string): Promise<Result> {
  try {
    moveStage(jobId, Stage.parse(stage));
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function salvarCard(jobId: string, input: unknown): Promise<Result> {
  try {
    const v = JobFields.merge(AppFields).parse(input);
    const job = getJob(jobId);
    if (!job?.app) throw new Error("Candidatura não encontrada.");
    updateJob(jobId, { title: v.title, level: v.level, company: v.company, location: v.location, work_model: v.work_model, url: v.url, salary: v.salary });
    if (v.stage !== job.app.stage) moveStage(jobId, v.stage);
    updateApplication(jobId, {
      priority: v.priority, applied_at: dateInputToIso(v.applied_at), next_action: v.next_action,
      next_action_at: dateInputToIso(v.next_action_at), deadline_at: dateInputToIso(v.deadline_at), notes: v.notes,
    });
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function registrarCandidatura(input: unknown): Promise<Result<{ id: string }>> {
  try {
    const v = JobFields.merge(AppFields).parse(input);
    const id = registerManual(
      { title: v.title, level: v.level, company: v.company, location: v.location, work_model: v.work_model, url: v.url, salary: v.salary, description: "" },
      {
        stage: v.stage, priority: v.priority,
        applied_at: dateInputToIso(v.applied_at) ?? (v.stage === "preparando" ? null : new Date().toISOString()), next_action: v.next_action,
        next_action_at: dateInputToIso(v.next_action_at), deadline_at: dateInputToIso(v.deadline_at), notes: v.notes,
      },
    );
    return done({ id });
  } catch (e) {
    return fail(e);
  }
}

export async function removerAcompanhamento(jobId: string): Promise<Result> {
  try {
    removeApplication(jobId);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ── preferências ──────────────────────────────────────────────
const SearchSchema = z.object({
  titles: z.array(z.string().trim().min(1).max(80)).min(1, "Informe pelo menos um cargo.").max(12),
  experience_levels: z.array(z.enum(["internship", "entry", "associate", "mid_senior", "director", "executive"])),
  remote_enabled: z.boolean(),
  remote_locations: z.array(z.string().trim().min(1).max(80)).max(6),
  onsite_enabled: z.boolean(),
  onsite_locations: z.array(z.string().trim().min(1).max(120)).max(6),
  date_posted: z.enum(["past_24_hours", "past_week", "past_month"]),
  max_pages: z.number().int().min(1).max(5),
  max_details: z.number().int().min(0).max(60),
  exclude_title_terms: z.array(z.string().trim().min(1).max(40)).max(40),
  gupy_enabled: z.boolean().default(true),
  gupy_max_age_days: z.number().int().min(1).max(120).default(45),
  inhire_enabled: z.boolean().default(true),
  inhire_tenants: z.array(z.string().transform(inhireTenant).refine((t) => /^[a-z0-9-]{1,60}$/.test(t), "Use o nome da empresa na InHire (o x de x.inhire.app) ou o link da página de vagas.")).max(80).transform((ts) => [...new Set(ts)]).default([]),
  inhire_max_age_days: z.number().int().min(1).max(365).default(90),
});

export async function salvarBusca(input: unknown): Promise<Result> {
  try {
    saveSearchConfig(SearchSchema.parse(input));
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function restaurar(chave: "search" | "weights"): Promise<Result> {
  resetSetting(chave);
  return done();
}

export async function salvarPesos(input: unknown): Promise<Result> {
  try {
    const n = z.number().min(0).max(100);
    const w = z.object({ cargo: n, nivel: n, formato: n, competencias: n, dominio: n, idioma: n }).parse(input);
    if (Object.values(w).every((x) => x === 0)) throw new Error("Pelo menos um critério precisa ter peso.");
    saveWeights(w);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function aplicarSugestao(action: { kind: "exclude_term" | "remove_title" | "disable_onsite"; value: string }): Promise<Result> {
  try {
    const cfg: SearchConfig = { ...DEFAULT_SEARCH, ...getSearchConfig() };
    if (action.kind === "exclude_term" && !cfg.exclude_title_terms.includes(action.value)) cfg.exclude_title_terms = [...cfg.exclude_title_terms, action.value];
    if (action.kind === "remove_title") cfg.titles = cfg.titles.filter((t) => t !== action.value);
    if (action.kind === "disable_onsite") cfg.onsite_enabled = false;
    saveSearchConfig(SearchSchema.parse(cfg));
    return done();
  } catch (e) {
    return fail(e);
  }
}
