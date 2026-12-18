"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adicionarVaga } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { JobFields, emptyJob } from "@/components/job-fields";
import { Button, Field, inputCls } from "@/components/ui";

export function AdicionarVaga() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ ...emptyJob, description: "" });
  const [erro, setErro] = useState("");
  const [pending, start] = useTransition();

  return (
    <>
      <Button onClick={() => (setV({ ...emptyJob, description: "" }), setErro(""), setOpen(true))}>Adicionar vaga</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Adicionar vaga encontrada por você" wide>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await adicionarVaga(v);
              if (!r.ok) return setErro(r.error);
              setOpen(false);
              router.push(`/vagas/${r.data!.id}`);
            });
          }}
        >
          <p className="text-sm text-fg-2">Cole os dados da vaga. Só o cargo é obrigatório; o que você não preencher aparece como “não informado”.</p>
          <JobFields v={v} set={(p) => setV((x) => ({ ...x, ...p }))} />
          <Field label="Descrição da vaga" hint="Cole o texto completo para o app comparar requisitos com seu currículo.">
            <textarea className={`${inputCls} h-40 py-2`} value={v.description} onChange={(e) => setV((x) => ({ ...x, description: e.target.value }))} />
          </Field>
          {erro && <p className="text-sm text-negative" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={pending}>{pending ? "Salvando…" : "Adicionar e analisar"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
