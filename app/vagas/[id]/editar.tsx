"use client";
import { useState, useTransition } from "react";
import { editarVaga } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { JobFields, type JobForm } from "@/components/job-fields";
import { Button, Field, inputCls } from "@/components/ui";

export function EditarVaga({ job }: { job: JobForm & { id: string; description: string } }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(job);
  const [erro, setErro] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <Button onClick={() => (setV(job), setErro(""), setOpen(true))}>Editar vaga</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Editar vaga" wide>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const { id, ...rest } = v;
              const r = await editarVaga(id, rest);
              if (!r.ok) setErro(r.error);
              else setOpen(false);
            });
          }}
        >
          <JobFields v={v} set={(p) => setV((x) => ({ ...x, ...p }))} />
          <Field label="Descrição da vaga">
            <textarea className={`${inputCls} h-48 py-2`} value={v.description} onChange={(e) => setV((x) => ({ ...x, description: e.target.value }))} />
          </Field>
          {erro && <p className="text-sm text-negative" role="alert">{erro}</p>}
          <div className="flex justify-end gap-2">
            <Button onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" variant="primary" disabled={pending}>Salvar e reanalisar</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
