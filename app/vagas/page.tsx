import { connection } from "next/server";
import { BuscaBar } from "@/components/busca";
import { PageHeader } from "@/components/ui";
import { dia, hoje } from "@/lib/datas";
import { statusBusca } from "@/lib/painel";
import { listJobs } from "@/lib/vagas";
import { AdicionarVaga } from "./adicionar";
import { Lista, type Linha } from "./lista";

export const metadata = { title: "Vagas" };

export default async function Vagas({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  await connection();
  const { filtro } = await searchParams;
  const h = hoje();
  const linhas: Linha[] = listJobs().map((j) => ({
    id: j.id, title: j.title, level: j.level, company: j.company, location: j.location, work_model: j.work_model, source: j.source,
    salary: j.salary, url: j.url, found_at: j.found_at, last_seen_at: j.last_seen_at, posted_text: j.posted_text, hoje: dia(j.found_at) === h,
    verdict: j.verdict, reason: j.reason, stage: j.app?.stage ?? null, details_loaded: !!j.details_loaded,
    score: j.analise?.score ?? null, veredito: j.analise?.veredito ?? null, justificativa: j.analise?.justificativa ?? "",
  }));
  return (
    <>
      <PageHeader title="Vagas" description="Tudo o que a busca encontrou e o que você adicionou, sem repetidas. Marque o que é relevante para o app aprender suas preferências.">
        <AdicionarVaga />
      </PageHeader>
      <BuscaBar s={statusBusca()} />
      <div className="mt-4">
        <Lista linhas={linhas} filtroInicial={filtro === "hoje" ? "hoje" : "ativas"} />
      </div>
    </>
  );
}
