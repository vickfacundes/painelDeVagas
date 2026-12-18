import "server-only";
import { all, get, newId, now, run } from "../db";
import { getSearchConfig } from "../config";
import { existeVariacaoPorCidade, insertJob, updateJob } from "../vagas";
import { norm, tituloBase, urlKey } from "../texto";
import { callTool, mcpConfig, withMcp, McpUnavailableError } from "./mcp-client";
import { buscarNaGupy } from "../gupy/client";
import { gupyJobUrl, gupySkipReason, gupyTerms, gupyToJob } from "../gupy/parse";
import { detalheNaInhire, listarNaInhire } from "../inhire/client";
import { inhireDetailSkipReason, inhireJobUrl, inhireListSkipReason, inhireToJob } from "../inhire/parse";
import { buildQueries, collectSearchEntries, foraDaJanela, linkedInJobUrl, searchArgs, skipReason, toJob, type JobPostingDetail, type LinkedInQuery, type SearchEntry } from "./parse";

export type SearchRun = {
  id: string; trigger: "manual" | "agendada"; status: "rodando" | "ok" | "parcial" | "erro";
  queries: number; queries_done: number; found: number; created: number; duplicates: number; skipped: number;
  error: string; started_at: string; finished_at: string | null;
};

export const latestRuns = (limit = 5) => all<SearchRun>("SELECT * FROM search_runs ORDER BY started_at DESC LIMIT ?", limit);

export function runningRun() {
  // "rodando" há mais de 30 min = abandonada (ex.: o app foi fechado no meio)
  const cutoff = new Date(Date.now() - 30 * 60_000).toISOString();
  run("UPDATE search_runs SET status = 'erro', error = 'Interrompida (o app foi fechado durante a busca?)', finished_at = ? WHERE status = 'rodando' AND started_at < ?", now(), cutoff);
  return get<SearchRun>("SELECT * FROM search_runs WHERE status = 'rodando' ORDER BY started_at DESC LIMIT 1") ?? null;
}

export const lastScheduledRun = () => get<SearchRun>("SELECT * FROM search_runs WHERE trigger = 'agendada' ORDER BY started_at DESC LIMIT 1") ?? null;

const patch = (runId: string, p: Partial<SearchRun>) => {
  const keys = Object.keys(p) as (keyof SearchRun)[];
  run(`UPDATE search_runs SET ${keys.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`, ...keys.map((k) => p[k] as string | number | null), runId);
};

/** Cria a execução e dispara a busca em segundo plano (LinkedIn via MCP, se configurado; Gupy e InHire, se ativadas). */
export function startSearch(trigger: SearchRun["trigger"]): { runId: string; promise: Promise<void> } {
  const cfg = getSearchConfig();
  const linkedin = mcpConfig() ? buildQueries(cfg) : [];
  const gupy = cfg.gupy_enabled && cfg.titles.length && (cfg.remote_enabled || cfg.onsite_enabled) ? gupyTerms(cfg) : [];
  const inhire = cfg.inhire_enabled && cfg.titles.length && (cfg.remote_enabled || cfg.onsite_enabled) ? cfg.inhire_tenants : [];
  if (!mcpConfig() && !cfg.gupy_enabled && !cfg.inhire_enabled) throw new McpUnavailableError("Nenhuma fonte de busca ativa: o LinkedIn MCP não está configurado e a Gupy e a InHire estão desligadas (Preferências).");
  if (runningRun()) throw new Error("Já existe uma busca em andamento. Aguarde ela terminar.");
  if (!linkedin.length && !gupy.length && !inhire.length) throw new Error("Nenhuma consulta configurada: ative remoto e/ou presencial e informe pelo menos um cargo.");
  const runId = newId();
  run("INSERT INTO search_runs (id, trigger, status, queries, started_at) VALUES (?,?,?,?,?)", runId, trigger, "rodando", linkedin.length + gupy.length + inhire.length, now());
  const promise = execute(runId, linkedin, gupy, inhire).catch((e) => patch(runId, { status: "erro", error: (e as Error).message.slice(0, 500), finished_at: now() }));
  return { runId, promise };
}

const STOP = /login|logad|expirou|excesso|rate/i;
const SESSAO_CAIU = "Os detalhes das vagas pararam de carregar (3 seguidas). A sessão do LinkedIn provavelmente caiu: faça o login do servidor de novo (Preferências → Conexão com o LinkedIn).";

async function execute(runId: string, queries: LinkedInQuery[], termosGupy: string[], empresasInhire: string[]) {
  const counts = { found: 0, created: 0, duplicates: 0, skipped: 0 };
  const errors: string[] = [];
  if (queries.length) {
    try {
      await executeLinkedIn(runId, queries, counts, errors);
    } catch (e) {
      errors.push((e as Error).message);
    }
  }
  if (errors.length) errors.forEach((e, i) => (errors[i] = `LinkedIn: ${e}`));
  if (termosGupy.length) await executeGupy(runId, termosGupy, queries.length, counts, errors);
  if (empresasInhire.length) await executeInhire(runId, empresasInhire, queries.length + termosGupy.length, counts, errors);
  const status: SearchRun["status"] = errors.length === 0 ? "ok" : counts.found > 0 ? "parcial" : "erro";
  patch(runId, { ...counts, status, error: errors.slice(0, 3).join(" | ").slice(0, 900), finished_at: now() });
}

type Counts = { found: number; created: number; duplicates: number; skipped: number };

/** Gupy: portal público, sem login. Só lê; nada é enviado. */
async function executeGupy(runId: string, termos: string[], feitas: number, counts: Counts, errors: string[]) {
  const cfg = getSearchConfig();
  const ts = now();
  const vistas = new Map<number, { job: Awaited<ReturnType<typeof buscarNaGupy>>[number]; termo: string }>();
  for (let i = 0; i < termos.length; i++) {
    try {
      for (const j of await buscarNaGupy(termos[i])) if (!vistas.has(j.id)) vistas.set(j.id, { job: j, termo: termos[i] });
    } catch (e) {
      errors.push(`Gupy (${termos[i]}): ${(e as Error).message}`);
    }
    patch(runId, { queries_done: feitas + i + 1, found: counts.found + vistas.size });
  }
  counts.found += vistas.size;
  // mesma vaga já vinda de outra fonte (ex.: LinkedIn): empresa + título iguais
  const existentes = new Set(all<{ title: string; company: string }>("SELECT title, company FROM jobs").map((j) => `${norm(j.company)}|${norm(tituloBase(j.title))}`));
  for (const { job: g, termo } of vistas.values()) {
    const url = gupyJobUrl(g);
    const dup = url ? get<{ id: string }>("SELECT id FROM jobs WHERE url_key = ?", urlKey(url)) : undefined;
    if (dup) {
      counts.duplicates++;
      run("UPDATE jobs SET last_seen_at = ? WHERE id = ?", ts, dup.id);
      continue;
    }
    if (!url || gupySkipReason(g, cfg)) {
      counts.skipped++;
      continue;
    }
    const job = gupyToJob(g, termo);
    const chave = `${norm(job.company)}|${norm(tituloBase(job.title))}`;
    if (job.company && existentes.has(chave)) {
      counts.duplicates++;
      continue;
    }
    existentes.add(chave);
    const r = insertJob({ ...job, source: "gupy", external_id: String(g.id), url, salary: "" });
    if (r.created) counts.created++;
    else counts.duplicates++;
  }
  patch(runId, { created: counts.created, duplicates: counts.duplicates, skipped: counts.skipped });
}

/** InHire: páginas públicas de carreira, uma por empresa, sem login. Só lê; nada é enviado. */
async function executeInhire(runId: string, empresas: string[], feitas: number, counts: Counts, errors: string[]) {
  const cfg = getSearchConfig();
  const ts = now();
  const existentes = new Set(all<{ title: string; company: string }>("SELECT title, company FROM jobs").map((j) => `${norm(j.company)}|${norm(tituloBase(j.title))}`));
  const falhas: string[] = [];
  for (let i = 0; i < empresas.length; i++) {
    const tenant = empresas[i];
    try {
      const { empresa, vagas } = await listarNaInhire(tenant);
      counts.found += vagas.length;
      for (const v of vagas) {
        const url = inhireJobUrl(tenant, v.jobId);
        const dup = get<{ id: string }>("SELECT id FROM jobs WHERE url_key = ?", urlKey(url));
        if (dup) {
          counts.duplicates++;
          run("UPDATE jobs SET last_seen_at = ? WHERE id = ?", ts, dup.id);
          continue;
        }
        if (inhireListSkipReason(v, cfg)) {
          counts.skipped++;
          continue;
        }
        // só abre a vaga (1 pedido) quando o título e o local já passaram
        const d = await detalheNaInhire(tenant, v.jobId);
        if (inhireDetailSkipReason(d, cfg)) {
          counts.skipped++;
          continue;
        }
        const job = inhireToJob(d, empresa);
        const chave = `${norm(job.company)}|${norm(tituloBase(job.title))}`;
        if (job.company && existentes.has(chave)) {
          counts.duplicates++;
          continue;
        }
        existentes.add(chave);
        const r = insertJob({ ...job, source: "inhire", external_id: v.jobId, url, salary: "" });
        if (r.created) counts.created++;
        else counts.duplicates++;
      }
    } catch (e) {
      falhas.push(`${tenant}: ${(e as Error).message}`);
    }
    patch(runId, { queries_done: feitas + i + 1, found: counts.found, created: counts.created, duplicates: counts.duplicates, skipped: counts.skipped });
  }
  // uma empresa que saiu da InHire não deve derrubar a busca inteira: só avisa
  if (falhas.length) errors.push(`InHire (${falhas.length} de ${empresas.length} empresas): ${falhas.slice(0, 3).join("; ")}`);
}

async function executeLinkedIn(runId: string, queries: LinkedInQuery[], counts: Counts, errors: string[]) {
  const cfg = getSearchConfig();
  const seen = new Map<string, { entry: SearchEntry; q: LinkedInQuery }>();
  const ts = now();

  await withMcp(async (c) => {
    // 1) buscas (só leitura)
    for (let i = 0; i < queries.length; i++) {
      const q = queries[i];
      try {
        const res = await callTool<Parameters<typeof collectSearchEntries>[0]>(c, "search_jobs", searchArgs(q, cfg));
        for (const e of collectSearchEntries(res)) if (!seen.has(e.job_id)) seen.set(e.job_id, { entry: e, q });
      } catch (e) {
        errors.push(`${q.keywords}: ${(e as Error).message}`);
        if (STOP.test((e as Error).message)) break;
      }
      patch(runId, { queries_done: i + 1, found: seen.size });
    }
    counts.found = seen.size;

    // 2) deduplica antes de abrir detalhes (cada detalhe é uma página aberta no LinkedIn)
    let budget = Math.max(0, cfg.max_details);
    const variacoes = new Set<string>();
    let vaziasSeguidas = 0;
    const detalhes = async (jobId: string): Promise<JobPostingDetail | null> => {
      // a página às vezes carrega incompleta: tenta de novo uma vez se a descrição vier vazia
      for (let tentativa = 0; tentativa < 2; tentativa++) {
        const d = await callTool<{ sections?: { job_posting?: JobPostingDetail } }>(c, "get_job_details", { job_id: jobId });
        const det = d.sections?.job_posting ?? null;
        if (det?.description?.trim()) {
          vaziasSeguidas = 0;
          return det;
        }
        if (tentativa === 1) {
          // com a sessão caída o LinkedIn mostra páginas vazias em vez de dar erro
          if (++vaziasSeguidas >= 3) throw new Error(SESSAO_CAIU);
          return det;
        }
      }
      return null;
    };
    for (const { entry, q } of seen.values()) {
      const url = linkedInJobUrl(entry.job_id);
      const dup = get<{ id: string; details_loaded: number }>("SELECT id, details_loaded FROM jobs WHERE url_key = ?", urlKey(url));
      if (dup) {
        counts.duplicates++;
        run("UPDATE jobs SET last_seen_at = ? WHERE id = ?", ts, dup.id);
        // vaga salva sem descrição numa busca anterior: completa agora, se houver orçamento
        if (!dup.details_loaded && budget > 0) {
          budget--;
          try {
            const det = await detalhes(entry.job_id);
            const job = toJob(entry, det, q);
            if (job.description) updateJob(dup.id, { description: job.description, location: job.location, work_model: job.work_model, level: job.level });
            if (job.posted_text) run("UPDATE jobs SET posted_text = ?, applicant_info = ? WHERE id = ?", job.posted_text, job.applicant_info, dup.id);
          } catch (e) {
            errors.push(`detalhes ${entry.job_id}: ${(e as Error).message}`);
            if (STOP.test((e as Error).message)) break;
          }
        }
        continue;
      }
      // mesma vaga publicada uma vez por cidade ("… (Remote, Fortaleza)"): só a primeira entra
      const base = tituloBase(entry.title);
      if (base !== entry.title.trim() && entry.company) {
        const key = `${norm(entry.company)}|${norm(base)}`;
        if (variacoes.has(key) || existeVariacaoPorCidade(entry.title, entry.company)) {
          counts.duplicates++;
          continue;
        }
        variacoes.add(key);
      }
      if (skipReason(entry.title, cfg) || budget <= 0) {
        counts.skipped++;
        continue;
      }
      budget--;
      let detail: JobPostingDetail | null = null;
      try {
        detail = await detalhes(entry.job_id);
      } catch (e) {
        errors.push(`detalhes ${entry.job_id}: ${(e as Error).message}`);
        if (STOP.test((e as Error).message)) break;
      }
      const job = toJob(entry, detail, q);
      if (!job.title || skipReason(job.title, cfg) || foraDaJanela(job.posted_text, cfg)) {
        counts.skipped++;
        continue;
      }
      const r = insertJob({ ...job, source: "linkedin", external_id: entry.job_id, url, salary: "" });
      if (r.created) counts.created++;
      else counts.duplicates++;
      patch(runId, { created: counts.created, duplicates: counts.duplicates, skipped: counts.skipped });
    }
  });
}
