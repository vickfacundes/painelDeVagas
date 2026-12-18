import { SOURCE_LABEL } from "@/lib/tipos";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Feedback } from "@/components/feedback";
import { Badge, Card, CardHeader, ExternalLink, Notice, Score, btn } from "@/components/ui";
import { VEREDITO_LABEL } from "@/lib/analise";
import { claudeDisponivel } from "@/lib/claude";
import { fmtData } from "@/lib/datas";
import { NAO_INFORMADO, STAGE_LABEL, WORK_MODEL_LABEL } from "@/lib/tipos";
import { getJob, getMaterials, jobMeta } from "@/lib/vagas";
import { EditarVaga } from "./editar";
import { Preparo } from "./preparo";

export default async function Vaga({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const j = getJob(id);
  if (!j) notFound();
  const a = j.analise;
  const meta = jobMeta(j);
  const mats = getMaterials(id);

  return (
    <>
      <Link href="/vagas" className="text-sm text-fg-2 hover:text-fg">← Vagas</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{j.title}</h1>
          <p className="mt-1 text-sm text-fg-2">
            {j.company || `Empresa ${NAO_INFORMADO}`} · Nível {j.level || NAO_INFORMADO} · {WORK_MODEL_LABEL[j.work_model]} · {j.location || `local ${NAO_INFORMADO}`} · Salário {j.salary || NAO_INFORMADO}
          </p>
          <p className="mt-1 text-xs text-fg-3">
            Fonte: {SOURCE_LABEL[j.source]} · encontrada em {fmtData(j.found_at)}
            {j.last_seen_at !== j.found_at && ` · vista de novo em ${fmtData(j.last_seen_at)}`}
            {j.posted_text && ` · publicada ${j.posted_text}`}
            {j.applicant_info && ` · ${j.applicant_info}`}
            {meta.query && ` · consulta: ${meta.query}`}
          </p>
          {j.app && (
            <p className="mt-2">
              <Badge tone="info">{STAGE_LABEL[j.app.stage]}</Badge>{" "}
              <Link href={`/candidaturas?card=${j.id}`} className="text-xs text-accent-text hover:underline">ver no acompanhamento</Link>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Feedback jobId={j.id} verdict={j.verdict} reason={j.reason} />
          <EditarVaga job={{ id: j.id, title: j.title, level: j.level, company: j.company, location: j.location, work_model: j.work_model, url: j.url, salary: j.salary, description: j.description }} />
          {j.url && <ExternalLink href={j.url} className={btn("secondary")}>Abrir vaga original</ExternalLink>}
        </div>
      </div>

      {!j.details_loaded && (
        <div className="mt-4">
          <Notice tone="warning">A descrição completa não foi carregada{j.source === "linkedin" ? " (o LinkedIn não devolveu os detalhes ou o limite por busca foi atingido)" : ""}. A análise usa só título, empresa e local. Cole a descrição em “Editar vaga” para analisar os requisitos.</Notice>
        </div>
      )}

      {!a ? (
        <div className="mt-4"><Notice tone="negative">Sem perfil (data/perfil.json), não há análise.</Notice></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <Card>
            <CardHeader title="Compatibilidade" hint="Estimativa explicável. Não é garantia de nada." />
            <div className="flex gap-4 px-4 py-4">
              <Score score={a.score} veredito={a.veredito} size="lg" />
              <div className="min-w-0">
                <p className="font-semibold">{VEREDITO_LABEL[a.veredito]}</p>
                <p className="mt-1 text-sm text-fg-2">{a.justificativa}</p>
                {a.ajuste.delta !== 0 && (
                  <div className="mt-2 text-xs text-fg-3">
                    <p>Análise {a.base} {a.ajuste.delta > 0 ? "+" : "−"} {Math.abs(a.ajuste.delta)} pelas suas marcações = {a.score}</p>
                    <ul className="mt-1 list-disc pl-4">{a.ajuste.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  </div>
                )}
              </div>
            </div>
            <table className="w-full border-t border-border text-sm">
              <caption className="sr-only">Critérios do score</caption>
              <thead className="text-left text-xs text-fg-3">
                <tr><th className="px-4 py-2 font-medium">Critério</th><th className="px-2 py-2 font-medium">Peso</th><th className="px-2 py-2 font-medium">Nota</th><th className="px-4 py-2 font-medium">Por quê</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {a.criterios.map((c) => (
                  <tr key={c.key} className="align-top">
                    <td className="px-4 py-2 font-medium whitespace-nowrap">{c.label}</td>
                    <td className="tnum px-2 py-2 text-fg-2">{c.weight}</td>
                    <td className="tnum px-2 py-2 whitespace-nowrap">{c.score === null ? <span className="text-fg-3">{NAO_INFORMADO}</span> : `${Math.round(c.score * 100)}%`}</td>
                    <td className="px-4 py-2 text-[13px] text-fg-2">{c.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-border px-4 py-2 text-xs text-fg-3">
              Critérios “{NAO_INFORMADO}” ficam fora da conta. Pesos editáveis em <Link href="/preferencias#pesos" className="underline">Preferências</Link>.
            </p>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader title={`Você atende (${a.atende.length})`} />
              {a.atende.length ? (
                <ul className="space-y-1.5 px-4 py-3 text-sm">
                  {a.atende.map((x) => <li key={x.item}><span className="text-positive" aria-hidden>✓ </span>{x.item} <span className="text-xs text-fg-3">— {x.evidencia}</span></li>)}
                </ul>
              ) : <p className="px-4 py-3 text-sm text-fg-2">Nada identificado com segurança.</p>}
            </Card>
            <Card>
              <CardHeader title={`Lacunas (${a.lacunas.length})`} hint="O que a vaga pede e não aparece no seu currículo. Não preenchemos com suposições." />
              {a.lacunas.length ? (
                <ul className="space-y-1.5 px-4 py-3 text-sm">{a.lacunas.map((x) => <li key={x}><span className="text-warning" aria-hidden>! </span>{x}</li>)}</ul>
              ) : <p className="px-4 py-3 text-sm text-fg-2">Nenhuma lacuna identificada{j.description ? "" : " (sem descrição para comparar)"}.</p>}
            </Card>
            {a.naoInformado.length > 0 && (
              <Card>
                <CardHeader title="Não informado na vaga" />
                <p className="px-4 py-3 text-sm text-fg-2">{a.naoInformado.join(" · ")}</p>
              </Card>
            )}
          </div>
        </div>
      )}

      <div className="mt-6">
        <Preparo
          job={{ id: j.id, title: j.title, company: j.company, url: j.url }}
          app={j.app ? { stage: j.app.stage, applied_at: j.app.applied_at } : null}
          mats={mats}
          claude={claudeDisponivel()}
        />
      </div>

      {j.description && (
        <details className="mt-6 rounded-lg border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Descrição da vaga</summary>
          <div className="whitespace-pre-wrap border-t border-border px-4 py-3 text-sm text-fg-2">{j.description}</div>
        </details>
      )}
    </>
  );
}
