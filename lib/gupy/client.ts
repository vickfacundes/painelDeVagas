import "server-only";
import { gupySearchUrl, type GupyJob } from "./parse";

/** Portal público da Gupy: só leitura, sem login e sem cookies. */
export async function buscarNaGupy(term: string, maxPaginas = 3): Promise<GupyJob[]> {
  const out: GupyJob[] = [];
  for (let p = 0; p < maxPaginas; p++) {
    const r = await fetch(gupySearchUrl(term, p * 100), { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20_000), cache: "no-store" });
    if (!r.ok) throw new Error(`a Gupy respondeu ${r.status}`);
    const d = (await r.json()) as { data?: GupyJob[]; pagination?: { total?: number } };
    out.push(...(d.data ?? []));
    if (!d.data?.length || out.length >= (d.pagination?.total ?? 0)) break;
  }
  return out;
}
