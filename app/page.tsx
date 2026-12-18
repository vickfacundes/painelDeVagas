import Link from "next/link";
import { connection } from "next/server";
import { BuscaBar } from "@/components/busca";
import { Badge, Card, CardHeader, Empty, LinkButton, Notice, PageHeader, Score } from "@/components/ui";
import { diasAte, fmtData } from "@/lib/datas";
import { VEREDITO_LABEL } from "@/lib/analise";
import { resumoPainel, statusBusca } from "@/lib/painel";
import { loadPerfil } from "@/lib/perfil";
import { STAGE_LABEL, WORK_MODEL_LABEL } from "@/lib/tipos";
import { listJobs } from "@/lib/vagas";

export default async function Painel() {
  await connection();
  const jobs = listJobs();
  const r = resumoPainel(jobs);
  const s = statusBusca();
  const perfil = loadPerfil();

  const stats = [
    { label: "Vagas novas hoje", value: r.encontradasHoje.length, hint: "encontradas pela busca (LinkedIn, Gupy e InHire)", href: "/vagas?filtro=hoje" },
    { label: "Em preparação", value: r.preparando.length, hint: "material pronto, ainda não enviado", href: "/candidaturas#preparando" },
    { label: "Enviadas", value: r.enviadas.length, hint: "você marcou como enviada", href: "/candidaturas" },
    { label: "Registradas à mão", value: r.manuais.length, hint: "candidaturas feitas por fora", href: "/candidaturas" },
    { label: "Entraram no acompanhamento hoje", value: r.acompanhadasHoje.length, hint: "preparadas ou registradas hoje", href: "/candidaturas" },
  ];

  return (
    <>
      <PageHeader title="Painel" description="Poucas candidaturas, bem escolhidas. O app encontra, analisa e prepara — quem envia é você." />
      {!perfil && (
        <div className="mb-4">
          <Notice tone="negative" title="Perfil não encontrado">Não achei data/perfil.json. Sem ele, não há análise de compatibilidade.</Notice>
        </div>
      )}
      <BuscaBar s={s} />

      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((x) => (
          <Link key={x.label} href={x.href} className="bg-surface px-4 py-3 hover:bg-surface-2">
            <dt className="text-xs text-fg-2">{x.label}</dt>
            <dd className="tnum mt-1 text-2xl font-semibold">{x.value}</dd>
            <dd className="text-[11px] text-fg-3">{x.hint}</dd>
          </Link>
        ))}
      </dl>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader title="Merecem sua atenção" hint="Vagas ainda não preparadas, ordenadas pelo score. Cada uma diz por quê.">
            <LinkButton href="/vagas" size="sm" variant="ghost">Ver todas</LinkButton>
          </CardHeader>
          {r.atencao.length === 0 ? (
            <div className="p-4">
              <Empty title={jobs.length ? "Nada novo para olhar agora" : "Nenhuma vaga ainda"}>
                {jobs.length ? "As vagas com boa aderência já estão em preparação ou foram marcadas." : "Rode uma busca ou adicione uma vaga que você encontrou."}
              </Empty>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {r.atencao.map((j) => (
                <li key={j.id}>
                  <Link href={`/vagas/${j.id}`} className="flex gap-3 px-4 py-3 hover:bg-surface-2">
                    <Score score={j.analise!.score} veredito={j.analise!.veredito} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{j.title}</p>
                      <p className="truncate text-xs text-fg-2">
                        {j.company || "Empresa não informada"} · {WORK_MODEL_LABEL[j.work_model]}
                        {j.location ? ` · ${j.location}` : ""}
                      </p>
                      <p className="mt-1 line-clamp-2 text-[13px] text-fg-2">
                        <span className="font-medium text-fg">{VEREDITO_LABEL[j.analise!.veredito]}:</span> {j.analise!.justificativa}
                      </p>
                      {j.analise!.ajuste.delta !== 0 && (
                        <p className="mt-0.5 text-[11px] text-fg-3">Inclui ajuste de {j.analise!.ajuste.delta > 0 ? "+" : ""}{j.analise!.ajuste.delta} pelas suas marcações.</p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Follow-ups e prazos" hint="Próximos 14 dias e atrasados." />
          {r.prazos.length === 0 ? (
            <p className="px-4 py-6 text-sm text-fg-2">Nada agendado. Defina a próxima ação nos cards de Candidaturas.</p>
          ) : (
            <ul className="divide-y divide-border">
              {r.prazos.map((p, i) => {
                const d = diasAte(p.quando);
                return (
                  <li key={i} className="px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link href={`/candidaturas?card=${p.job.id}`} className="truncate text-sm font-medium hover:underline">{p.texto}</Link>
                      <Badge tone={d < 0 ? "negative" : d <= 2 ? "warning" : "neutral"}>
                        {d < 0 ? `atrasado ${-d}d` : d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`}
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-fg-2">
                      {p.tipo} · {p.job.title} · {p.job.company} · {fmtData(p.quando)} · {STAGE_LABEL[p.job.app!.stage]}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <p className="mt-6 text-xs text-fg-3">
        Encontrada = veio da busca ou você adicionou. Em preparação = você gerou o material. Enviada = você confirmou que enviou. O app não envia candidaturas nem mensagens.
      </p>
    </>
  );
}
