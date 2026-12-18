import Link from "next/link";
import { connection } from "next/server";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { MODEL, claudeDisponivel } from "@/lib/claude";
import { getSearchConfig, getWeights } from "@/lib/config";
import { fmtData, fmtDataHora } from "@/lib/datas";
import { mcpConfig } from "@/lib/linkedin/mcp-client";
import { latestRuns } from "@/lib/linkedin/search";
import { anosEmProduto, loadPerfil, perfilPath } from "@/lib/perfil";
import { suggestAdjustments } from "@/lib/sinais";
import { VERDICT_LABEL } from "@/lib/tipos";
import { feedbackRows, signals } from "@/lib/vagas";
import { FormBusca, FormPesos, Sugestoes, TestarConexao } from "./forms";

export const metadata = { title: "Preferências" };

const Code = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[12px]">{children}</code>;
const Pre = ({ children }: { children: string }) => <pre className="mt-1 overflow-x-auto rounded-md bg-surface-2 px-3 py-2 font-mono text-[12px] leading-relaxed">{children}</pre>;

export default async function Preferencias() {
  await connection();
  const cfg = getSearchConfig();
  const w = getWeights();
  const sig = signals();
  const sug = suggestAdjustments(sig, cfg);
  const fb = feedbackRows();
  const mcp = mcpConfig();
  const runs = latestRuns(5);
  const perfil = loadPerfil();

  return (
    <>
      <PageHeader title="Preferências" description="O que buscar, como pontuar e o que o app aprendeu com suas marcações. Nada aqui muda sozinho." />
      <nav aria-label="Seções" className="mb-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-2">
        {[["busca", "Busca"], ["pesos", "Pesos do score"], ["aprendizado", "Aprendizado"], ["conexao", "Conexão com o LinkedIn"], ["claude", "Claude"], ["perfil", "Seu perfil"]].map(([id, l]) => (
          <a key={id} href={`#${id}`} className="hover:text-fg hover:underline">{l}</a>
        ))}
      </nav>

      <div className="space-y-6">
        <Card id="busca" className="scroll-mt-20">
          <CardHeader title="Busca no LinkedIn" hint="Cada cargo vira uma consulta para remoto e outra para cada cidade presencial/híbrida. Resultados repetidos são juntados." />
          <FormBusca cfg={cfg} />
        </Card>

        <Card id="pesos" className="scroll-mt-20">
          <CardHeader title="Pesos do score" hint="Quanto cada critério conta na compatibilidade. Critérios sem informação na vaga ficam fora da conta. Mudou, recalcula tudo na hora." />
          <FormPesos w={w} />
        </Card>

        <Card id="aprendizado" className="scroll-mt-20">
          <CardHeader title="O que o app aprendeu" hint="A partir das vagas que você marcou. Os sinais ajustam o score em até ±15 pontos (sempre mostrado separado) e geram sugestões que você aplica se quiser." />
          <div className="grid gap-6 px-4 py-4 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">Sinais</h3>
              {sig.length === 0 ? (
                <p className="mt-1 text-sm text-fg-2">Ainda não há sinais. Eles aparecem quando uma característica se repete em pelo menos 2 vagas marcadas, com tendência clara.</p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm">
                  {sig.map((s) => (
                    <li key={s.key} className="flex items-center justify-between gap-2">
                      <span>{s.label}</span>
                      <span className="flex items-center gap-2 text-xs text-fg-3">
                        {s.positive} relevante · {s.negative} não
                        <Badge tone={s.direction === "up" ? "positive" : "warning"}>{s.weight > 0 ? "+" : ""}{s.weight}</Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <h3 className="mt-5 text-sm font-semibold">Sugestões de ajuste</h3>
              <Sugestoes sug={sug} />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Suas marcações ({fb.length})</h3>
              {fb.length === 0 ? <p className="mt-1 text-sm text-fg-2">Use ↑ Relevante, ↓ Irrelevante ou ✕ Descartada na lista de vagas.</p> : (
                <ul className="mt-2 max-h-80 divide-y divide-border overflow-y-auto text-sm">
                  {fb.map((r) => (
                    <li key={r.id} className="py-1.5">
                      <Link href={`/vagas/${r.id}`} className="hover:underline">{r.title}</Link> <span className="text-xs text-fg-3">· {r.company} · {fmtData(r.fb_at)}</span>
                      <p className="text-xs text-fg-2"><Badge tone={r.verdict === "relevante" ? "positive" : r.verdict === "irrelevante" ? "warning" : "neutral"}>{VERDICT_LABEL[r.verdict]}</Badge> {r.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>

        <Card id="conexao" className="scroll-mt-20">
          <CardHeader title="Conexão com o LinkedIn (MCP)" hint="Servidor open source eliasbiondo/linkedin-mcp-server. Só leitura: busca vagas e abre detalhes. Não tem como se candidatar nem mandar mensagens.">
            <Badge tone={mcp ? "positive" : "warning"}>{mcp ? `Configurado (${mcp.mode === "http" ? "HTTP" : "stdio"})` : "Não configurado"}</Badge>
          </CardHeader>
          <div className="space-y-4 px-4 py-4 text-sm">
            {mcp && <TestarConexao />}
            <details open={!mcp}>
              <summary className="cursor-pointer font-medium">Como conectar (uma vez)</summary>
              <ol className="mt-2 list-decimal space-y-3 pl-5 text-fg-2">
                <li>Instale o <Code>uv</Code> (ele baixa o Python 3.12 que o servidor exige):<Pre>{"curl -LsSf https://astral.sh/uv/install.sh | sh"}</Pre></li>
                <li>Baixe e prepare o servidor:<Pre>{"git clone https://github.com/eliasbiondo/linkedin-mcp-server ~/linkedin-mcp-server\ncd ~/linkedin-mcp-server\nuv sync\nuv run patchright install"}</Pre></li>
                <li>Faça login no LinkedIn <strong>na janela que o próprio servidor abre</strong>. Este app nunca vê nem guarda sua senha ou cookies:<Pre>{"uv run linkedin-mcp-server --login"}</Pre></li>
                <li>Crie o arquivo <Code>.env.local</Code> na pasta deste app com:<Pre>{"LINKEDIN_MCP_DIR=/Users/<você>/linkedin-mcp-server"}</Pre>
                  Ou, se preferir deixar o servidor rodando à parte (<Code>uv run linkedin-mcp-server --transport streamable-http --host 127.0.0.1 --port 8000</Code>), use <Code>LINKEDIN_MCP_URL=http://127.0.0.1:8000/mcp</Code>.</li>
                <li>Reinicie o app (<Code>npm run dev</Code>) e clique em “Testar conexão”.</li>
              </ol>
              <p className="mt-3 text-xs text-fg-3">Aviso do próprio projeto: automatizar o LinkedIn pode contrariar os termos de uso dele. Mantenha poucas páginas e poucos detalhes por busca.</p>
            </details>
            <details>
              <summary className="cursor-pointer font-medium">Busca diária automática</summary>
              <div className="mt-2 space-y-2 text-fg-2">
                <p>O app não tem um agendador próprio. Com o app aberto, o macOS pode chamar a busca todo dia. Rode <Code>crontab -e</Code> e adicione (todo dia às 8h):</p>
                <Pre>{`0 8 * * * curl -s -X POST -H "x-busca: agendada" http://127.0.0.1:3200/api/busca-agendada`}</Pre>
                <p>Se o computador estiver desligado ou o app fechado, a busca não acontece — o Painel avisa quando a busca diária não rodou nas últimas 24 h, e aí é só usar “Atualizar busca”.</p>
              </div>
            </details>
            <div>
              <h3 className="font-medium">Últimas buscas</h3>
              {runs.length === 0 ? <p className="mt-1 text-fg-2">Nenhuma ainda.</p> : (
                <table className="mt-2 w-full text-left text-xs">
                  <thead className="text-fg-3"><tr><th className="py-1 font-medium">Quando</th><th className="font-medium">Tipo</th><th className="font-medium">Status</th><th className="font-medium">Resultado</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {runs.map((r) => (
                      <tr key={r.id} className="align-top">
                        <td className="tnum py-1.5">{fmtDataHora(r.started_at)}</td>
                        <td>{r.trigger}</td>
                        <td>{r.status}</td>
                        <td className="text-fg-2">{r.found} encontradas · {r.created} novas · {r.duplicates} repetidas · {r.skipped} ignoradas{r.error && <span className="block text-negative">{r.error}</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </Card>

        <Card id="claude" className="scroll-mt-20">
          <CardHeader title="Claude (opcional)" hint="Para textos de candidatura mais adaptados. Sem ele, o app usa o modelo local, que funciona sem internet.">
            <Badge tone={claudeDisponivel() ? "positive" : "neutral"}>{claudeDisponivel() ? `Disponível · ${MODEL}` : "Não configurado"}</Badge>
          </CardHeader>
          <div className="space-y-2 px-4 py-4 text-sm text-fg-2">
            <p>Para ativar, faça login no Console da Anthropic pelo terminal com <Code>ant auth login</Code>, ou coloque <Code>ANTHROPIC_API_KEY=…</Code> no <Code>.env.local</Code>. Depois reinicie o app.</p>
            <p>Quando você clica em “Preparar com Claude”, seu perfil (sem telefone) e o texto da vaga vão para a API. O app descarta textos que citem números que não estão no seu perfil e nunca coloca no currículo competências fora da sua lista.</p>
          </div>
        </Card>

        <Card id="perfil" className="scroll-mt-20">
          <CardHeader title="Seu perfil" hint="Tirado do seu currículo original e do que você já confirmou. Não há formulário para preencher." />
          <div className="space-y-2 px-4 py-4 text-sm text-fg-2">
            {perfil ? (
              <>
                <p><strong className="text-fg">{perfil.nome}</strong> · {perfil.objetivo.join(", ")} · ~{anosEmProduto(perfil)} anos como Product Designer · {perfil.experiencias.length} experiências · {perfil.competencias.length} competências</p>
                <p>Segmentos: {perfil.dominios.join(", ")} · Idiomas: {perfil.idiomas.map((i) => `${i.idioma} ${i.nivel}`).join(", ")}</p>
                <p>Itens que você ainda não confirmou (nunca entram no currículo): {perfil.nao_confirmado.join(", ")}.</p>
              </>
            ) : <p className="text-negative">Arquivo de perfil não encontrado.</p>}
            <p className="text-xs text-fg-3">Arquivo: <Code>{perfilPath().replace(process.env.HOME ?? "", "~")}</Code> — fica só neste computador, fora do git. Para corrigir ou acrescentar algo, edite esse arquivo; a análise relê na hora.</p>
          </div>
        </Card>
      </div>
    </>
  );
}
