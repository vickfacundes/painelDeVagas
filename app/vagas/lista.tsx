"use client";
import { SOURCE_LABEL, type JobSource } from "@/lib/tipos";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Feedback } from "@/components/feedback";
import { Badge, Empty, Score, cx, inputCls } from "@/components/ui";
import { fmtData } from "@/lib/datas";
import { STAGE_LABEL, VEREDITO_LABEL, WORK_MODEL_LABEL, type Stage, type Verdict, type WorkModel } from "@/lib/tipos";

export type Linha = {
  id: string; title: string; level: string; company: string; location: string; work_model: WorkModel; source: JobSource;
  salary: string; url: string; found_at: string; last_seen_at: string; posted_text: string; hoje: boolean;
  verdict: Verdict | null; reason: string; stage: Stage | null; details_loaded: boolean;
  score: number | null; veredito: "atencao" | "olhar" | "baixa" | null; justificativa: string;
};

type Filtro = "ativas" | "hoje" | "atencao" | "relevante" | "nao_marcadas" | "ocultas" | "todas";
const FILTROS: { id: Filtro; label: string }[] = [
  { id: "ativas", label: "Ativas" },
  { id: "hoje", label: "Novas hoje" },
  { id: "atencao", label: "Merecem atenção" },
  { id: "relevante", label: "Relevantes" },
  { id: "nao_marcadas", label: "Sem marcação" },
  { id: "ocultas", label: "Irrelevantes e descartadas" },
  { id: "todas", label: "Todas" },
];

export function Lista({ linhas, filtroInicial }: { linhas: Linha[]; filtroInicial: Filtro }) {
  const [filtro, setFiltro] = useState<Filtro>(filtroInicial);
  const [q, setQ] = useState("");
  const [formato, setFormato] = useState<"" | WorkModel>("");
  const [ordem, setOrdem] = useState<"score" | "recentes">("score");

  const visiveis = useMemo(() => {
    const n = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const qq = n(q.trim());
    return linhas
      .filter((l) => {
        const oculta = l.verdict === "irrelevante" || l.verdict === "descartada";
        if (filtro === "ativas" && oculta) return false;
        if (filtro === "hoje" && !l.hoje) return false;
        if (filtro === "atencao" && (oculta || l.veredito !== "atencao")) return false;
        if (filtro === "relevante" && l.verdict !== "relevante") return false;
        if (filtro === "nao_marcadas" && l.verdict) return false;
        if (filtro === "ocultas" && !oculta) return false;
        if (formato && l.work_model !== formato) return false;
        if (qq && !n(`${l.title} ${l.company} ${l.location}`).includes(qq)) return false;
        return true;
      })
      .sort((a, b) => (ordem === "score" ? (b.score ?? -1) - (a.score ?? -1) || b.found_at.localeCompare(a.found_at) : b.found_at.localeCompare(a.found_at)));
  }, [linhas, filtro, q, formato, ordem]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filtro">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={cx("h-8 rounded-full px-3 text-[13px] font-medium", filtro === f.id ? "bg-fg text-bg" : "text-fg-2 hover:bg-surface-2")}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <input className={cx(inputCls, "!w-48")} placeholder="Buscar cargo, empresa…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
          <select className={cx(inputCls, "!w-36")} value={formato} onChange={(e) => setFormato(e.target.value as WorkModel)} aria-label="Formato">
            <option value="">Todo formato</option>
            <option value="remote">Remoto</option>
            <option value="hybrid">Híbrido</option>
            <option value="onsite">Presencial</option>
          </select>
          <select className={cx(inputCls, "!w-36")} value={ordem} onChange={(e) => setOrdem(e.target.value as "score")} aria-label="Ordenar">
            <option value="score">Maior score</option>
            <option value="recentes">Mais recentes</option>
          </select>
        </div>
      </div>

      <p className="mt-3 text-xs text-fg-3" aria-live="polite">{visiveis.length} de {linhas.length} vagas</p>

      {visiveis.length === 0 ? (
        <div className="mt-2">
          <Empty title={linhas.length ? "Nenhuma vaga com esse filtro" : "Nenhuma vaga ainda"}>
            {linhas.length ? "Troque o filtro ou a busca." : "Rode “Atualizar busca” ou use “Adicionar vaga” para colar uma vaga que você achou."}
          </Empty>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {visiveis.map((l) => (
            <li key={l.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <Link href={`/vagas/${l.id}`} className="flex min-w-0 flex-1 gap-3">
                {l.score !== null ? <Score score={l.score} veredito={l.veredito ?? undefined} /> : <span className="h-7 w-10" />}
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 font-medium">
                    <span className="truncate">{l.title}</span>
                    {l.hoje && <Badge tone="accent">nova hoje</Badge>}
                    {l.stage && <Badge tone="info">{STAGE_LABEL[l.stage]}</Badge>}
                    {l.veredito && <Badge tone={l.veredito === "atencao" ? "positive" : l.veredito === "olhar" ? "warning" : "neutral"}>{VEREDITO_LABEL[l.veredito]}</Badge>}
                  </p>
                  <p className="truncate text-xs text-fg-2">
                    {l.company || "Empresa não informada"} · {WORK_MODEL_LABEL[l.work_model]}{l.location ? ` · ${l.location}` : ""} · {l.salary || "salário não informado"}
                  </p>
                  <p className="text-[11px] text-fg-3">
                    {SOURCE_LABEL[l.source]} · encontrada em {fmtData(l.found_at)}
                    {l.posted_text ? ` · publicada ${l.posted_text}` : ""}
                    {!l.details_loaded && " · sem descrição completa"}
                  </p>
                </div>
              </Link>
              <Feedback jobId={l.id} verdict={l.verdict} reason={l.reason} compact />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
