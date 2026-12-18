import { dia, diasAte, hoje } from "./datas";
import { lastScheduledRun, latestRuns, runningRun } from "./linkedin/search";
import { getSearchConfig } from "./config";
import { mcpConfig } from "./linkedin/mcp-client";
import type { JobView } from "./vagas";

export function resumoPainel(jobs: JobView[]) {
  const h = hoje();
  const apps = jobs.filter((j) => j.app);
  const encontradasHoje = jobs.filter((j) => j.source !== "manual" && dia(j.found_at) === h);
  const enviadas = apps.filter((j) => j.app!.stage !== "preparando" && !j.app!.registered_manually);
  const manuais = apps.filter((j) => j.app!.registered_manually);
  const preparando = apps.filter((j) => j.app!.stage === "preparando");
  const acompanhadasHoje = apps.filter((j) => dia(j.app!.created_at) === h);

  const atencao = jobs
    .filter((j) => !j.app && j.verdict !== "irrelevante" && j.verdict !== "descartada" && j.analise && j.analise.veredito !== "baixa")
    .sort((a, b) => (b.analise!.score - a.analise!.score) || b.found_at.localeCompare(a.found_at))
    .slice(0, 6);

  const prazos = apps
    .filter((j) => j.app!.stage !== "encerrada")
    .flatMap((j) => [
      ...(j.app!.next_action_at ? [{ job: j, tipo: "Próxima ação" as const, quando: j.app!.next_action_at, texto: j.app!.next_action || "Próxima ação" }] : []),
      ...(j.app!.deadline_at ? [{ job: j, tipo: "Prazo" as const, quando: j.app!.deadline_at, texto: "Prazo da vaga" }] : []),
    ])
    .filter((x) => diasAte(x.quando) <= 14)
    .sort((a, b) => a.quando.localeCompare(b.quando));

  return { encontradasHoje, enviadas, manuais, preparando, acompanhadasHoje, atencao, prazos, totalVagas: jobs.length };
}

export function statusBusca() {
  const last = latestRuns(1)[0] ?? null;
  const agendada = lastScheduledRun();
  return {
    configurado: !!mcpConfig() || getSearchConfig().gupy_enabled || getSearchConfig().inhire_enabled,
    rodando: runningRun(),
    ultima: last,
    agendadaRecente: !!agendada && Date.now() - Date.parse(agendada.started_at) < 26 * 3600_000,
    ultimaAgendada: agendada,
  };
}
