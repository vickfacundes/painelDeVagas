import { startSearch } from "@/lib/linkedin/search";

/**
 * Busca diária: chamada pelo agendador do macOS (crontab/launchd) com
 *   curl -s -X POST -H "x-busca: agendada" http://127.0.0.1:3200/api/busca-agendada
 * Exige o cabeçalho x-busca — um site qualquer aberto no seu navegador não consegue enviá-lo
 * (o navegador bloqueia cabeçalhos customizados entre origens sem permissão CORS, que este app não dá).
 * Só funciona com o app aberto (npm run dev ou npm start).
 */
export async function POST(req: Request) {
  if (req.headers.get("x-busca") !== "agendada") return Response.json({ ok: false, error: "Cabeçalho ausente." }, { status: 403 });
  try {
    const { runId, promise } = startSearch("agendada");
    await promise; // o agendador espera terminar; o resultado aparece no painel
    return Response.json({ ok: true, runId });
  } catch (e) {
    return Response.json({ ok: false, error: (e as Error).message }, { status: 409 });
  }
}
