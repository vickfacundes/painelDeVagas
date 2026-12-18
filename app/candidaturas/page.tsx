import { connection } from "next/server";
import { PageHeader } from "@/components/ui";
import { isoToDateInput } from "@/lib/datas";
import { listJobs } from "@/lib/vagas";
import { Quadro, type CardRow } from "./quadro";

export const metadata = { title: "Candidaturas" };

export default async function Candidaturas({ searchParams }: { searchParams: Promise<{ card?: string }> }) {
  await connection();
  const { card } = await searchParams;
  const rows: CardRow[] = listJobs()
    .filter((j) => j.app)
    .map((j) => ({
      id: j.id, title: j.title, level: j.level, company: j.company, location: j.location, work_model: j.work_model, url: j.url, salary: j.salary,
      stage: j.app!.stage, priority: j.app!.priority, applied_at: isoToDateInput(j.app!.applied_at), next_action: j.app!.next_action,
      next_action_at: isoToDateInput(j.app!.next_action_at), deadline_at: isoToDateInput(j.app!.deadline_at), notes: j.app!.notes,
      manual: !!j.app!.registered_manually, updated_at: j.app!.updated_at,
    }));
  return (
    <>
      <PageHeader title="Candidaturas" description="Arraste os cards entre as etapas ou use “Mover para”. Tudo é salvo na hora." />
      <Quadro rows={rows} abrir={card ?? null} />
    </>
  );
}
