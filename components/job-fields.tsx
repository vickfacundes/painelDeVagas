"use client";
import { Field, inputCls } from "./ui";

export type JobForm = { title: string; level: string; company: string; location: string; work_model: "" | "remote" | "hybrid" | "onsite"; url: string; salary: string };
export const emptyJob: JobForm = { title: "", level: "", company: "", location: "", work_model: "", url: "", salary: "" };

export function JobFields<T extends JobForm>({ v, set }: { v: T; set: (p: Partial<T>) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Cargo *" className="sm:col-span-2">
        <input required className={inputCls} value={v.title} onChange={(e) => set({ title: e.target.value } as Partial<T>)} maxLength={200} />
      </Field>
      <Field label="Nível">
        <select className={inputCls} value={v.level} onChange={(e) => set({ level: e.target.value } as Partial<T>)}>
          <option value="">Não informado</option>
          {["Júnior", "Pleno", "Sênior", "Pleno/Sênior", "Especialista", "Staff/Liderança"].map((x) => <option key={x}>{x}</option>)}
        </select>
      </Field>
      <Field label="Empresa">
        <input className={inputCls} value={v.company} onChange={(e) => set({ company: e.target.value } as Partial<T>)} maxLength={200} />
      </Field>
      <Field label="Formato">
        <select className={inputCls} value={v.work_model} onChange={(e) => set({ work_model: e.target.value as JobForm["work_model"] } as Partial<T>)}>
          <option value="">Não informado</option>
          <option value="remote">Remoto</option>
          <option value="hybrid">Híbrido</option>
          <option value="onsite">Presencial</option>
        </select>
      </Field>
      <Field label="Localização">
        <input className={inputCls} value={v.location} onChange={(e) => set({ location: e.target.value } as Partial<T>)} maxLength={200} placeholder="Ex.: Curitiba, PR" />
      </Field>
      <Field label="Link da vaga">
        <input type="url" className={inputCls} value={v.url} onChange={(e) => set({ url: e.target.value } as Partial<T>)} placeholder="https://…" />
      </Field>
      <Field label="Salário" hint="Deixe vazio se a vaga não informa.">
        <input className={inputCls} value={v.salary} onChange={(e) => set({ salary: e.target.value } as Partial<T>)} maxLength={200} />
      </Field>
    </div>
  );
}
