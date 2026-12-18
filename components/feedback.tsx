"use client";
import { useState, useTransition } from "react";
import { marcarVaga } from "@/app/actions";
import { VERDICT_LABEL, type Verdict } from "@/lib/tipos";
import { Dialog } from "./dialog";
import { Button, cx, inputCls } from "./ui";

const CHIPS: Record<Verdict, string[]> = {
  relevante: ["Cargo certo", "Segmento que gosto", "Empresa interessante", "Boa faixa salarial"],
  irrelevante: ["Senioridade errada", "Fora do meu foco", "Formato/local não serve", "Pede algo que não tenho"],
  descartada: ["Já me candidatei antes", "Empresa que não quero", "Vaga antiga", "Duplicada"],
};
const ICON: Record<Verdict, string> = { relevante: "↑", irrelevante: "↓", descartada: "✕" };

export function Feedback({ jobId, verdict, reason, compact }: { jobId: string; verdict: Verdict | null; reason: string; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<Verdict | null>(null);
  const [txt, setTxt] = useState("");
  const [erro, setErro] = useState("");

  const save = (v: Verdict | null, r = "") =>
    start(async () => {
      const res = await marcarVaga(jobId, v, r);
      if (!res.ok) setErro(res.error);
      else setOpen(null);
    });

  return (
    <div className="flex items-center gap-1" role="group" aria-label="Marcar vaga">
      {(Object.keys(VERDICT_LABEL) as Verdict[]).map((v) => {
        const active = verdict === v;
        return (
          <button
            key={v}
            type="button"
            disabled={pending}
            aria-pressed={active}
            title={active ? `${VERDICT_LABEL[v]}${reason ? ` — ${reason}` : ""} (clique para desmarcar)` : `Marcar como ${VERDICT_LABEL[v].toLowerCase()}`}
            onClick={() => (active ? save(null) : (setTxt(""), setErro(""), setOpen(v)))}
            className={cx(
              "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors",
              active
                ? v === "relevante" ? "border-transparent bg-positive-soft text-positive" : v === "irrelevante" ? "border-transparent bg-warning-soft text-warning" : "border-transparent bg-surface-3 text-fg-2"
                : "border-border text-fg-3 hover:bg-surface-2 hover:text-fg",
            )}
          >
            <span aria-hidden>{ICON[v]}</span>
            {!compact && VERDICT_LABEL[v]}
            {compact && <span className="sr-only">{VERDICT_LABEL[v]}</span>}
          </button>
        );
      })}
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? `Marcar como ${VERDICT_LABEL[open].toLowerCase()}` : ""}>
        {open && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              save(open, txt);
            }}
            className="space-y-3"
          >
            <p className="text-sm text-fg-2">Motivo (opcional). Ajuda o app a entender o que você prefere — nada muda sozinho.</p>
            <div className="flex flex-wrap gap-1.5">
              {CHIPS[open].map((c) => (
                <button key={c} type="button" onClick={() => setTxt(c)} className={cx("rounded-full border px-2.5 py-1 text-xs", txt === c ? "border-accent bg-accent-soft text-accent-text" : "border-border text-fg-2 hover:bg-surface-2")}>
                  {c}
                </button>
              ))}
            </div>
            <input className={inputCls} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Escreva um motivo" maxLength={300} aria-label="Motivo" />
            {erro && <p className="text-sm text-negative" role="alert">{erro}</p>}
            <div className="flex justify-end gap-2">
              <Button onClick={() => setOpen(null)}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={pending}>Salvar</Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
