"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { buscarAgora } from "@/app/actions";
import { fmtDataHora } from "@/lib/datas";
import type { SearchRun } from "@/lib/linkedin/search";
import { Button, Notice } from "./ui";

export type BuscaStatus = { configurado: boolean; rodando: SearchRun | null; ultima: SearchRun | null; agendadaRecente: boolean; ultimaAgendada: SearchRun | null };

const STATUS: Record<SearchRun["status"], string> = { rodando: "em andamento", ok: "concluída", parcial: "concluída com erros", erro: "falhou" };

export function BuscaBar({ s }: { s: BuscaStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [erro, setErro] = useState("");
  const rodando = s.rodando;

  useEffect(() => {
    if (!rodando) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [rodando, router]);

  if (!s.configurado) {
    return (
      <Notice tone="warning" title="Nenhuma fonte de busca ativa">
        O LinkedIn MCP não está configurado neste computador e as buscas na Gupy e na InHire estão desligadas. Você pode ligá-las em Preferências ou
        adicionar vagas à mão. <Link href="/preferencias#conexao" className="font-medium underline">Ver Preferências</Link>
      </Notice>
    );
  }

  const u = s.ultima;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <div className="min-w-0 text-sm" aria-live="polite">
        {rodando ? (
          <p>
            <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-accent align-middle" aria-hidden />
            Buscando no LinkedIn, na Gupy e na InHire… consulta {rodando.queries_done} de {rodando.queries} · {rodando.found} encontradas · {rodando.created} novas
          </p>
        ) : u ? (
          <p className="text-fg-2">
            Última busca ({u.trigger === "manual" ? "manual" : "agendada"}) {STATUS[u.status]} em <span className="tnum">{fmtDataHora(u.finished_at ?? u.started_at)}</span>
            {" · "}
            {u.found} encontradas, {u.created} novas, {u.duplicates} repetidas, {u.skipped} ignoradas
          </p>
        ) : (
          <p className="text-fg-2">Nenhuma busca feita ainda.</p>
        )}
        <p className="mt-0.5 text-xs text-fg-3">
          {s.agendadaRecente ? "A busca diária automática rodou nas últimas 24 h." : "A busca diária automática não rodou nas últimas 24 h — use “Atualizar busca” (é uma busca manual)."}
        </p>
        {u?.error && !rodando && <p className="mt-1 text-xs text-negative">{u.error}</p>}
        {erro && <p className="mt-1 text-xs text-negative" role="alert">{erro}</p>}
      </div>
      <Button
        variant="primary"
        disabled={pending || !!rodando}
        onClick={() =>
          start(async () => {
            setErro("");
            const r = await buscarAgora();
            if (!r.ok) setErro(r.error);
            router.refresh();
          })
        }
      >
        {rodando ? "Buscando…" : pending ? "Iniciando…" : "Atualizar busca"}
      </Button>
    </div>
  );
}
