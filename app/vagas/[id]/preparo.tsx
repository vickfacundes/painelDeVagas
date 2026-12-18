"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { marcarEnviada, prepararCandidatura, salvarMateriais } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { Badge, Button, Card, CardHeader, ExternalLink, Field, Notice, btn, inputCls } from "@/components/ui";
import { fmtData, fmtDataHora, hoje } from "@/lib/datas";
import { STAGE_LABEL, type Stage } from "@/lib/tipos";
import type { Materials } from "@/lib/vagas";

const TIPO: Record<Materials["suggestions"][number]["tipo"], { label: string; tone: "positive" | "info" | "warning" | "neutral" }> = {
  destacar: { label: "Destacar", tone: "positive" },
  termo: { label: "Termo da vaga", tone: "info" },
  ordem: { label: "Ordem", tone: "info" },
  lacuna: { label: "Lacuna", tone: "warning" },
  aviso: { label: "Aviso", tone: "neutral" },
};

export function Preparo({ job, app, mats, claude }: {
  job: { id: string; title: string; company: string; url: string };
  app: { stage: Stage; applied_at: string | null } | null;
  mats: Materials | null;
  claude: boolean;
}) {
  const [pending, start] = useTransition();
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [resume, setResume] = useState(mats?.resume ?? "");
  const [message, setMessage] = useState(mats?.message ?? "");
  const [salvo, setSalvo] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [regerar, setRegerar] = useState<null | boolean>(null);
  const [data, setData] = useState(hoje());
  const [copiado, setCopiado] = useState(false);
  const [baseMats, setBaseMats] = useState(mats);

  // quando o servidor devolve material novo (gerado de novo), atualiza os campos
  if (mats !== baseMats) {
    setBaseMats(mats);
    setResume(mats?.resume ?? "");
    setMessage(mats?.message ?? "");
  }

  const gerar = (usarClaude: boolean) =>
    start(async () => {
      setErro("");
      setAviso("");
      const r = await prepararCandidatura(job.id, usarClaude);
      if (!r.ok) setErro(r.error);
      else if (r.aviso) setAviso(r.aviso);
      setRegerar(null);
    });

  const salvar = () =>
    start(async () => {
      const r = await salvarMateriais(job.id, { resume, message });
      if (!r.ok) setErro(r.error);
      else setSalvo("Alterações salvas.");
    });

  const alterado = !!mats && (resume !== mats.resume || message !== mats.message);
  const enviada = app && app.stage !== "preparando";

  if (!mats) {
    return (
      <Card>
        <CardHeader title="Preparar candidatura" hint="Gera sugestões para o currículo, um currículo compatível com ATS e uma mensagem. Tudo editável antes de usar." />
        <div className="space-y-3 px-4 py-4">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" disabled={pending} onClick={() => gerar(false)}>{pending ? "Gerando…" : "Preparar candidatura"}</Button>
            {claude && <Button disabled={pending} onClick={() => gerar(true)}>Preparar com Claude</Button>}
          </div>
          <p className="text-xs text-fg-3">
            {claude
              ? "“Preparar candidatura” usa o modelo local (sem IA, só com o que está no seu perfil). “Com Claude” envia seu perfil (sem telefone) e a vaga para a API da Anthropic para escrever textos mais adaptados; números que não estão no seu perfil são descartados."
              : "Usa o modelo local: sem IA, só com o que está no seu perfil. Para textos mais adaptados com o Claude, veja Preferências → Claude (opcional)."}
          </p>
          {erro && <Notice tone="negative">{erro}</Notice>}
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Candidatura preparada"
        hint={`Gerado ${mats.origin === "claude" ? "com Claude" : "pelo modelo local"} em ${fmtDataHora(mats.generated_at)}${mats.edited_at ? ` · editado em ${fmtDataHora(mats.edited_at)}` : ""}. Revise antes de usar.`}
      >
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setRegerar(false)}>Gerar de novo</Button>
          {claude && <Button size="sm" variant="ghost" disabled={pending} onClick={() => setRegerar(true)}>Gerar com Claude</Button>}
        </div>
      </CardHeader>

      <div className="space-y-6 px-4 py-4">
        {aviso && <Notice tone="warning">{aviso}</Notice>}
        {erro && <Notice tone="negative">{erro}</Notice>}

        <section>
          <h3 className="text-sm font-semibold">1. Ajustes sugeridos no currículo</h3>
          {mats.suggestions.length === 0 ? <p className="mt-1 text-sm text-fg-2">Nenhum ajuste específico.</p> : (
            <ul className="mt-2 space-y-2">
              {mats.suggestions.map((s, i) => (
                <li key={i} className="flex gap-2 text-sm"><Badge tone={TIPO[s.tipo].tone} className="mt-0.5 shrink-0">{TIPO[s.tipo].label}</Badge><span className="text-fg-2">{s.texto}</span></li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-sm font-semibold">2. Currículo compatível com ATS</h3>
            <Link href={`/curriculo/${job.id}`} target="_blank" className={btn("secondary", "sm")}>Ver para imprimir / salvar PDF ↗</Link>
          </div>
          <p className="mt-1 text-xs text-fg-3">Uma coluna, sem tabelas nem imagens. Marcação: “## ” seção, “### ” cargo, “- ” item. O telefone fica como [telefone] para você completar no PDF.</p>
          <textarea aria-label="Currículo ATS" className={`${inputCls} mt-2 h-96 py-2 font-mono text-[12.5px] leading-relaxed`} value={resume} onChange={(e) => (setResume(e.target.value), setSalvo(""))} />
        </section>

        <section>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-sm font-semibold">3. Mensagem para recrutador(a) ou time</h3>
            <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(message); setCopiado(true); setTimeout(() => setCopiado(false), 1500); }}>{copiado ? "Copiada" : "Copiar"}</Button>
          </div>
          <p className="mt-1 text-xs text-fg-3">O app não envia mensagens. Copie e envie você mesma, se quiser.</p>
          <textarea aria-label="Mensagem" className={`${inputCls} mt-2 h-52 py-2`} value={message} onChange={(e) => (setMessage(e.target.value), setSalvo(""))} />
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={!alterado || pending} onClick={salvar}>Salvar alterações</Button>
          {salvo && !alterado && <span className="text-sm text-positive" role="status">{salvo}</span>}
          {alterado && <span className="text-xs text-fg-3">Há alterações não salvas.</span>}
        </div>

        <section className="rounded-md border border-border bg-surface-2 px-4 py-3">
          <h3 className="text-sm font-semibold">4. Enviar</h3>
          {enviada ? (
            <p className="mt-1 text-sm text-fg-2">
              Marcada como enviada em {fmtData(app!.applied_at)} · etapa atual: {STAGE_LABEL[app!.stage]}. <Link href={`/candidaturas?card=${job.id}`} className="underline">Abrir no acompanhamento</Link>
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-fg-2">O app não tem como se candidatar por você. Abra a vaga original, envie lá e depois confirme aqui.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {job.url ? <ExternalLink href={job.url} className={btn("secondary")}>Abrir vaga original</ExternalLink> : <span className="text-xs text-fg-3">Sem link da vaga.</span>}
                <Button variant="primary" onClick={() => setConfirmar(true)}>Já enviei — marcar como enviada</Button>
              </div>
            </>
          )}
        </section>
      </div>

      <Dialog open={confirmar} onClose={() => setConfirmar(false)} title="Confirmar candidatura enviada">
        <div className="space-y-3 text-sm">
          <p>Você confirma que enviou a candidatura para <strong>{job.title}</strong>{job.company ? <> na <strong>{job.company}</strong></> : ""}?</p>
          <p className="text-fg-2">Isso só registra no seu acompanhamento: a vaga vai para “Candidatura enviada” no kanban. Nada é enviado a ninguém.</p>
          {alterado && <Notice tone="warning">Você tem alterações não salvas no currículo ou na mensagem.</Notice>}
          <Field label="Data do envio"><input type="date" className={inputCls} value={data} max={hoje()} onChange={(e) => setData(e.target.value)} /></Field>
          {erro && <p className="text-negative" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setConfirmar(false)}>Cancelar</Button>
            <Button variant="primary" disabled={pending} onClick={() => start(async () => { const r = await marcarEnviada(job.id, data); if (!r.ok) setErro(r.error); else setConfirmar(false); })}>Confirmar envio</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={regerar !== null} onClose={() => setRegerar(null)} title="Gerar de novo?">
        <div className="space-y-3 text-sm">
          <p>Isso substitui as sugestões, o currículo e a mensagem atuais{mats.edited_at || alterado ? ", incluindo as suas edições" : ""}.</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setRegerar(null)}>Cancelar</Button>
            <Button variant="primary" disabled={pending} onClick={() => gerar(!!regerar)}>{pending ? "Gerando…" : "Gerar de novo"}</Button>
          </div>
        </div>
      </Dialog>
    </Card>
  );
}
