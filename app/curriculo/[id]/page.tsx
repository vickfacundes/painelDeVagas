import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getJob, getMaterials } from "@/lib/vagas";
import { Imprimir } from "./imprimir";

export const metadata = { title: "Currículo ATS" };

/** Renderiza a marcação simples do currículo: "# " nome, "## " seção, "### " cargo, "- " item. */
function render(text: string) {
  const out: React.ReactNode[] = [];
  let items: string[] = [];
  const flush = (k: number) => {
    if (items.length) out.push(<ul key={`ul${k}`} style={{ margin: "2px 0 6px", paddingLeft: 18, listStyle: "disc" }}>{items.map((t, i) => <li key={i} style={{ margin: "1px 0" }}>{t}</li>)}</ul>);
    items = [];
  };
  text.split("\n").forEach((raw, i) => {
    const l = raw.trimEnd();
    if (l.startsWith("- ")) return void items.push(l.slice(2));
    flush(i);
    if (l.startsWith("### ")) out.push(<h3 key={i} style={{ fontSize: 12, fontWeight: 700, margin: "8px 0 0" }}>{l.slice(4)}</h3>);
    else if (l.startsWith("## ")) out.push(<h2 key={i} style={{ fontSize: 12.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4, margin: "12px 0 3px", borderBottom: "1px solid #999", paddingBottom: 2 }}>{l.slice(3)}</h2>);
    else if (l.startsWith("# ")) out.push(<h1 key={i} style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{l.slice(2)}</h1>);
    else if (l.trim()) out.push(<p key={i} style={{ margin: "1px 0" }}>{l}</p>);
  });
  flush(-1);
  return out;
}

export default async function Curriculo({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const job = getJob(id);
  const m = getMaterials(id);
  if (!job || !m) notFound();
  return (
    <>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-sm text-fg-2">Currículo para <strong>{job.title}</strong>{job.company ? ` · ${job.company}` : ""}. Clique no texto para completar o [telefone] antes de imprimir (essa edição não é salva; para salvar, edite na página da vaga). Na janela de impressão, escolha “Salvar como PDF”.</p>
        <Imprimir />
      </div>
      <article
        className="mx-auto max-w-[210mm] bg-white p-[14mm] text-black shadow-sm print:max-w-none print:p-0 print:shadow-none"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        style={{ outline: "none", fontFamily: "Arial, Helvetica, sans-serif", fontSize: 11, lineHeight: 1.4 }}
      >
        {render(m.resume)}
      </article>
    </>
  );
}
