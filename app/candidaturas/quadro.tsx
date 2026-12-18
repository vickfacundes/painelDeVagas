"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { marcarEnviada, moverEtapa, registrarCandidatura, removerAcompanhamento, salvarCard } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { JobFields, emptyJob, type JobForm } from "@/components/job-fields";
import { Badge, Button, Empty, ExternalLink, Field, cx, inputCls } from "@/components/ui";
import { diasAte, hoje } from "@/lib/datas";
import { KANBAN, PRIORITY_LABEL, STAGE_LABEL, WORK_MODEL_LABEL, type Priority, type Stage } from "@/lib/tipos";

export type CardRow = JobForm & {
  id: string; stage: Stage; priority: Priority; applied_at: string; next_action: string; next_action_at: string; deadline_at: string;
  notes: string; manual: boolean; updated_at: string;
};
type Form = Omit<CardRow, "id" | "manual" | "updated_at">;
const emptyForm: Form = { ...emptyJob, stage: "enviada", priority: "media", applied_at: "", next_action: "", next_action_at: "", deadline_at: "", notes: "" };

const fmt = (d: string) => (d ? d.split("-").reverse().join("/") : "");
const PRI_TONE: Record<Priority, "negative" | "warning" | "neutral"> = { alta: "negative", media: "warning", baixa: "neutral" };

export function Quadro({ rows, abrir }: { rows: CardRow[]; abrir: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [erro, setErro] = useState("");
  const [q, setQ] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [cargo, setCargo] = useState("");
  const [etapa, setEtapa] = useState<"" | Stage>("");
  const [prio, setPrio] = useState<"" | Priority>("");
  const [editando, setEditando] = useState<CardRow | "novo" | null>(() => rows.find((r) => r.id === abrir) ?? null);
  const [form, setForm] = useState<Form>(() => {
    const r = rows.find((x) => x.id === abrir);
    return r ? { ...r } : emptyForm;
  });
  const [enviar, setEnviar] = useState<CardRow | null>(null);
  const [dataEnvio, setDataEnvio] = useState(hoje());
  const [remover, setRemover] = useState(false);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<Stage | null>(null);
  const [otimista, setOtimista] = useState<Record<string, Stage>>({});

  const stageOf = (r: CardRow) => otimista[r.id] ?? r.stage;
  const empresas = useMemo(() => [...new Set(rows.map((r) => r.company).filter(Boolean))].sort(), [rows]);
  const cargos = useMemo(() => [...new Set(rows.map((r) => r.title).filter(Boolean))].sort(), [rows]);
  const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const filtrados = rows.filter((r) =>
    (!q || n(`${r.title} ${r.company} ${r.notes} ${r.next_action}`).includes(n(q))) &&
    (!empresa || r.company === empresa) && (!cargo || r.title === cargo) && (!etapa || stageOf(r) === etapa) && (!prio || r.priority === prio),
  );
  const preparando = filtrados.filter((r) => stageOf(r) === "preparando");
  const filtrosAtivos = !!(q || empresa || cargo || etapa || prio);

  const mover = (id: string, stage: Stage) => {
    setOtimista((o) => ({ ...o, [id]: stage }));
    start(async () => {
      const r = await moverEtapa(id, stage);
      if (!r.ok) setErro(r.error);
      setOtimista((o) => { const { [id]: _, ...rest } = o; return rest; });
    });
  };

  const abrirCard = (r: CardRow | "novo") => {
    setErro("");
    setEditando(r);
    setForm(r === "novo" ? { ...emptyForm, applied_at: hoje() } : { ...r });
  };
  const fechar = () => {
    setEditando(null);
    if (abrir) router.replace("/candidaturas", { scroll: false });
  };

  return (
    <>
      <div className="flex flex-wrap items-end gap-2">
        <input className={cx(inputCls, "!w-52")} placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar candidaturas" />
        <select className={cx(inputCls, "!w-40")} value={empresa} onChange={(e) => setEmpresa(e.target.value)} aria-label="Empresa"><option value="">Toda empresa</option>{empresas.map((x) => <option key={x}>{x}</option>)}</select>
        <select className={cx(inputCls, "!w-44")} value={cargo} onChange={(e) => setCargo(e.target.value)} aria-label="Cargo"><option value="">Todo cargo</option>{cargos.map((x) => <option key={x}>{x}</option>)}</select>
        <select className={cx(inputCls, "!w-44")} value={etapa} onChange={(e) => setEtapa(e.target.value as Stage)} aria-label="Etapa"><option value="">Toda etapa</option>{(["preparando", ...KANBAN.map((k) => k.id)] as Stage[]).map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select>
        <select className={cx(inputCls, "!w-36")} value={prio} onChange={(e) => setPrio(e.target.value as Priority)} aria-label="Prioridade"><option value="">Toda prioridade</option>{(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</select>
        {filtrosAtivos && <Button variant="ghost" onClick={() => (setQ(""), setEmpresa(""), setCargo(""), setEtapa(""), setPrio(""))}>Limpar filtros</Button>}
        <Button variant="primary" className="ml-auto" onClick={() => abrirCard("novo")}>Registrar candidatura</Button>
      </div>
      {erro && !editando && <p className="mt-2 text-sm text-negative" role="alert">{erro}</p>}

      {rows.length === 0 ? (
        <div className="mt-6">
          <Empty title="Nenhuma candidatura ainda" action={<Button variant="primary" onClick={() => abrirCard("novo")}>Registrar candidatura</Button>}>
            Prepare uma candidatura a partir de uma vaga, ou registre uma que você fez por fora (ex.: no site da empresa).
          </Empty>
        </div>
      ) : (
        <>
          <section id="preparando" className="mt-5" aria-labelledby="prep-t">
            <h2 id="prep-t" className="text-sm font-semibold">Em preparação <span className="tnum text-fg-3">({preparando.length})</span></h2>
            <p className="text-xs text-fg-3">Material pronto, mas você ainda não confirmou o envio. Fica fora do kanban até lá.</p>
            {preparando.length > 0 && (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {preparando.map((r) => (
                  <li key={r.id} className="rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2.5">
                    <p className="truncate text-sm font-medium">{r.title}</p>
                    <p className="truncate text-xs text-fg-2">{r.company || "Empresa não informada"}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Link href={`/vagas/${r.id}`} className="inline-flex h-7 items-center rounded-md border border-border-strong px-2.5 text-[13px] hover:bg-surface-2">Revisar material</Link>
                      <Button size="sm" variant="primary" onClick={() => (setErro(""), setDataEnvio(hoje()), setEnviar(r))}>Marcar como enviada</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="mt-6 -mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            <div className="grid min-w-[1100px] grid-cols-5 gap-3">
              {KANBAN.map((col) => {
                const cards = filtrados.filter((r) => stageOf(r) === col.id);
                return (
                  <section
                    key={col.id}
                    aria-labelledby={`col-${col.id}`}
                    onDragOver={(e) => { if (arrastando) { e.preventDefault(); setSobre(col.id); } }}
                    onDragLeave={() => setSobre((s) => (s === col.id ? null : s))}
                    onDrop={(e) => { e.preventDefault(); if (arrastando && rows.find((r) => r.id === arrastando)?.stage !== col.id) mover(arrastando, col.id); setArrastando(null); setSobre(null); }}
                    className={cx("flex min-h-64 flex-col rounded-lg bg-surface-2 p-2 transition-colors", sobre === col.id && "bg-accent-soft ring-2 ring-accent")}
                  >
                    <h2 id={`col-${col.id}`} className="flex items-center justify-between px-1.5 pb-2 pt-1 text-[13px] font-semibold">
                      {col.label} <span className="tnum font-normal text-fg-3">{cards.length}</span>
                    </h2>
                    <ul className="flex flex-1 flex-col gap-2">
                      {cards.map((r) => {
                        const prox = r.next_action_at ? diasAte(`${r.next_action_at}T12:00:00-03:00`) : null;
                        return (
                          <li
                            key={r.id}
                            draggable
                            onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; setArrastando(r.id); }}
                            onDragEnd={() => { setArrastando(null); setSobre(null); }}
                            className={cx("rounded-md border border-border bg-surface p-2.5 shadow-[var(--shadow)]", arrastando === r.id && "opacity-50")}
                          >
                            <button type="button" onClick={() => abrirCard(r)} className="block w-full text-left">
                              <p className="text-[13px] font-medium leading-snug">{r.title}{r.level && <span className="font-normal text-fg-2"> · {r.level}</span>}</p>
                              <p className="mt-0.5 text-xs text-fg-2">{r.company || "Empresa não informada"}</p>
                              <p className="mt-0.5 text-[11px] text-fg-3">{WORK_MODEL_LABEL[r.work_model]}{r.location ? ` · ${r.location}` : ""}</p>
                              <p className="mt-0.5 text-[11px] text-fg-3">Enviada {fmt(r.applied_at) || "—"} · {r.salary || "salário não informado"}</p>
                              {r.next_action && (
                                <p className={cx("mt-1.5 text-xs", prox !== null && prox < 0 ? "text-negative" : "text-fg-2")}>
                                  → {r.next_action}{r.next_action_at && ` (${fmt(r.next_action_at)})`}
                                </p>
                              )}
                              {r.notes && <p className="mt-1 line-clamp-2 text-[11px] text-fg-3">{r.notes}</p>}
                            </button>
                            <div className="mt-2 flex items-center justify-between gap-1">
                              <Badge tone={PRI_TONE[r.priority]}>Prioridade {PRIORITY_LABEL[r.priority].toLowerCase()}</Badge>
                              {r.url && <ExternalLink href={r.url} className="text-[11px] text-accent-text hover:underline">Vaga</ExternalLink>}
                            </div>
                            <select
                              aria-label={`Mover ${r.title} para`}
                              className="mt-2 h-7 w-full rounded border border-border bg-surface px-1 text-xs text-fg-2"
                              value={stageOf(r)}
                              onChange={(e) => mover(r.id, e.target.value as Stage)}
                              disabled={pending}
                            >
                              {KANBAN.map((k) => <option key={k.id} value={k.id}>{k.id === stageOf(r) ? `Etapa: ${k.label}` : `Mover para: ${k.label}`}</option>)}
                            </select>
                          </li>
                        );
                      })}
                      {cards.length === 0 && <li className="px-1.5 py-4 text-center text-xs text-fg-3">{filtrosAtivos ? "Nada com esses filtros" : "Arraste um card para cá"}</li>}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        </>
      )}

      <Dialog open={!!editando} onClose={fechar} title={editando === "novo" ? "Registrar candidatura" : "Editar candidatura"} wide>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = editando === "novo" ? await registrarCandidatura(form) : await salvarCard((editando as CardRow).id, form);
              if (!r.ok) return setErro(r.error);
              fechar();
            });
          }}
        >
          {editando === "novo" && <p className="text-sm text-fg-2">Para candidaturas feitas fora do app (site da empresa, indicação etc.). Ficam marcadas como “registradas à mão”.</p>}
          <JobFields v={form} set={(p) => setForm((f) => ({ ...f, ...p }))} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Etapa">
              <select className={inputCls} value={form.stage} onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value as Stage }))}>
                {(["preparando", ...KANBAN.map((k) => k.id)] as Stage[]).map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
              </select>
            </Field>
            <Field label="Prioridade">
              <select className={inputCls} value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as Priority }))}>
                {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
              </select>
            </Field>
            <Field label="Data da candidatura"><input type="date" className={inputCls} value={form.applied_at} onChange={(e) => setForm((f) => ({ ...f, applied_at: e.target.value }))} /></Field>
            <Field label="Próxima ação / follow-up" className="sm:col-span-2"><input className={inputCls} value={form.next_action} maxLength={300} placeholder="Ex.: mandar mensagem para a recrutadora" onChange={(e) => setForm((f) => ({ ...f, next_action: e.target.value }))} /></Field>
            <Field label="Quando"><input type="date" className={inputCls} value={form.next_action_at} onChange={(e) => setForm((f) => ({ ...f, next_action_at: e.target.value }))} /></Field>
            <Field label="Prazo da vaga (se houver)"><input type="date" className={inputCls} value={form.deadline_at} onChange={(e) => setForm((f) => ({ ...f, deadline_at: e.target.value }))} /></Field>
          </div>
          <Field label="Anotações"><textarea className={`${inputCls} h-28 py-2`} value={form.notes} maxLength={5000} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></Field>
          {erro && <p className="text-sm text-negative" role="alert">{erro}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {editando !== "novo" && editando ? (
              <div className="flex gap-2">
                <Link href={`/vagas/${editando.id}`} className="text-sm text-accent-text hover:underline">Ver vaga e análise</Link>
                <button type="button" className="text-sm text-negative hover:underline" onClick={() => setRemover(true)}>Tirar do acompanhamento</button>
              </div>
            ) : <span />}
            <div className="flex gap-2">
              <Button onClick={fechar}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
            </div>
          </div>
        </form>
      </Dialog>

      <Dialog open={remover} onClose={() => setRemover(false)} title="Tirar do acompanhamento?">
        <div className="space-y-3 text-sm">
          <p>A candidatura sai do kanban (anotações e datas são apagadas). A vaga e o material preparado continuam na lista de Vagas.</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setRemover(false)}>Cancelar</Button>
            <Button variant="danger" disabled={pending} onClick={() => start(async () => { const id = (editando as CardRow).id; await removerAcompanhamento(id); setRemover(false); fechar(); })}>Tirar</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={!!enviar} onClose={() => setEnviar(null)} title="Confirmar candidatura enviada">
        {enviar && (
          <div className="space-y-3 text-sm">
            <p>Você confirma que enviou a candidatura para <strong>{enviar.title}</strong>{enviar.company && <> na <strong>{enviar.company}</strong></>}?</p>
            <p className="text-fg-2">Só registra no acompanhamento. Nada é enviado a ninguém.</p>
            <Field label="Data do envio"><input type="date" className={inputCls} value={dataEnvio} max={hoje()} onChange={(e) => setDataEnvio(e.target.value)} /></Field>
            {erro && <p className="text-negative" role="alert">{erro}</p>}
            <div className="flex justify-end gap-2">
              <Button onClick={() => setEnviar(null)}>Cancelar</Button>
              <Button variant="primary" disabled={pending} onClick={() => start(async () => { const r = await marcarEnviada(enviar.id, dataEnvio); if (!r.ok) setErro(r.error); else setEnviar(null); })}>Confirmar envio</Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
