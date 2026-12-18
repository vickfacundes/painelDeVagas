import "server-only";
import { INHIRE_API, type InhireDetail, type InhireListItem } from "./parse";

/** Páginas públicas de carreira da InHire: só leitura, sem login e sem cookies. */
async function getJson<T>(path: string, tenant: string): Promise<T> {
  const r = await fetch(`${INHIRE_API}${path}`, {
    headers: { Accept: "application/json", "X-Tenant": tenant },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (r.status === 404) throw new Error("empresa não encontrada na InHire");
  if (!r.ok) throw new Error(`a InHire respondeu ${r.status}`);
  return (await r.json()) as T;
}

export async function listarNaInhire(tenant: string): Promise<{ empresa: string; vagas: InhireListItem[] }> {
  const d = await getJson<{ tenantName?: string; jobsPage?: InhireListItem[] }>("/job-posts/public/pages", tenant);
  return { empresa: (d.tenantName ?? tenant).trim(), vagas: d.jobsPage ?? [] };
}

export const detalheNaInhire = (tenant: string, jobId: string) => getJson<InhireDetail>(`/job-posts/public/pages/${encodeURIComponent(jobId)}`, tenant);
