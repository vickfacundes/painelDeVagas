"use client";
import { useState, useTransition } from "react";
import { aplicarSugestao, restaurar, salvarBusca, salvarPesos, testarConexao } from "@/app/actions";
import { Button, Field, Notice, cx, inputCls, labelCls } from "@/components/ui";
import type { SearchConfig, Weights } from "@/lib/config";
import type { McpStatus } from "@/lib/linkedin/mcp-client";
import type { Suggestion } from "@/lib/sinais";

function Tags({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [txt, setTxt] = useState("");
  const add = () => {
    const v = txt.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setTxt("");
  };
  return (
    <div>
      <span className={labelCls}>{label}</span>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2 py-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded bg-surface-2 py-0.5 pl-2 pr-1 text-[13px]">
            {v}
            <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} className="rounded px-1 text-fg-3 hover:text-negative" aria-label={`Remover ${v}`}>✕</button>
          </span>
        ))}
        <input
          className="min-w-32 flex-1 bg-transparent text-sm outline-none placeholder:text-fg-3"
          value={txt}
          placeholder={placeholder ?? "Adicionar e Enter"}
          aria-label={`Adicionar em ${label}`}
          onChange={(e) => setTxt(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }}
          onBlur={add}
        />
      </div>
    </div>
  );
}

const LEVELS: [string, string][] = [["entry", "Júnior"], ["associate", "Pleno (associate)"], ["mid_senior", "Pleno/Sênior (mid-senior)"], ["director", "Diretoria"]];

function useSave() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string) =>
    start(async () => {
      const r = await fn();
      setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: (r as { error: string }).error });
    });
  return { pending, msg, run, setMsg };
}

export function FormBusca({ cfg }: { cfg: SearchConfig }) {
  const [v, setV] = useState(cfg);
  const s = useSave();
  const set = (p: Partial<SearchConfig>) => (setV((x) => ({ ...x, ...p })), s.setMsg(null));
  return (
    <form className="space-y-4 px-4 py-4" onSubmit={(e) => { e.preventDefault(); s.run(() => salvarBusca(v), "Busca salva. Vale para a próxima atualização."); }}>
      <Tags label="Cargos" values={v.titles} onChange={(titles) => set({ titles })} />
      <fieldset>
        <legend className={labelCls}>Níveis (filtro do LinkedIn)</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {LEVELS.map(([id, l]) => (
            <label key={id} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={v.experience_levels.includes(id)} onChange={(e) => set({ experience_levels: e.target.checked ? [...v.experience_levels, id] : v.experience_levels.filter((x) => x !== id) })} />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={v.remote_enabled} onChange={(e) => set({ remote_enabled: e.target.checked })} /> Buscar vagas remotas</label>
          {v.remote_enabled && <Tags label="Regiões para remoto" values={v.remote_locations} onChange={(remote_locations) => set({ remote_locations })} placeholder="Ex.: Worldwide, Brasil" />}
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={v.onsite_enabled} onChange={(e) => set({ onsite_enabled: e.target.checked })} /> Buscar presencial/híbrido</label>
          {v.onsite_enabled && <Tags label="Cidades aceitas" values={v.onsite_locations} onChange={(onsite_locations) => set({ onsite_locations })} placeholder="Ex.: Curitiba, Paraná, Brasil" />}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-4 rounded-md border border-border px-3 py-3">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={v.gupy_enabled} onChange={(e) => set({ gupy_enabled: e.target.checked })} /> Buscar também na Gupy (portal público, sem login)</label>
        {v.gupy_enabled && (
          <Field label="Idade máxima na Gupy (dias)" hint="Vagas publicadas há mais tempo ficam de fora."><input type="number" min={1} max={120} className={inputCls + " w-28"} value={v.gupy_max_age_days} onChange={(e) => set({ gupy_max_age_days: Number(e.target.value) })} /></Field>
        )}
      </div>
      <div className="space-y-3 rounded-md border border-border px-3 py-3">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={v.inhire_enabled} onChange={(e) => set({ inhire_enabled: e.target.checked })} /> Buscar também na InHire (páginas de carreira, sem login)</label>
          {v.inhire_enabled && (
            <Field label="Idade máxima na InHire (dias)" hint="Conta a última vez que a vaga foi publicada."><input type="number" min={1} max={365} className={inputCls + " w-28"} value={v.inhire_max_age_days} onChange={(e) => set({ inhire_max_age_days: Number(e.target.value) })} /></Field>
          )}
        </div>
        {v.inhire_enabled && (
          <Tags label="Empresas na InHire" values={v.inhire_tenants} onChange={(inhire_tenants) => set({ inhire_tenants })} placeholder="Ex.: sympla ou https://sympla.inhire.app/vagas" />
        )}
        {v.inhire_enabled && <p className="text-xs text-fg-3">A InHire não tem busca central: o app olha só as empresas desta lista. Achou uma vaga em x.inhire.app? Adicione o x aqui.</p>}
      </div>
      <Tags label="Ignorar títulos com" values={v.exclude_title_terms} onChange={(exclude_title_terms) => set({ exclude_title_terms })} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Publicadas em">
          <select className={inputCls} value={v.date_posted} onChange={(e) => set({ date_posted: e.target.value as SearchConfig["date_posted"] })}>
            <option value="past_24_hours">Últimas 24 horas</option>
            <option value="past_week">Última semana</option>
            <option value="past_month">Último mês</option>
          </select>
        </Field>
        <Field label="Páginas por consulta" hint="Cada página = ~25 vagas e uma página aberta no LinkedIn."><input type="number" min={1} max={5} className={inputCls} value={v.max_pages} onChange={(e) => set({ max_pages: Number(e.target.value) })} /></Field>
        <Field label="Detalhes por busca" hint="Vagas novas cuja descrição é aberta. Menos = menos risco de bloqueio."><input type="number" min={0} max={60} className={inputCls} value={v.max_details} onChange={(e) => set({ max_details: Number(e.target.value) })} /></Field>
      </div>
      {s.msg && <Notice tone={s.msg.ok ? "positive" : "negative"}>{s.msg.text}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={s.pending}>Salvar busca</Button>
        <Button disabled={s.pending} onClick={() => s.run(async () => { const r = await restaurar("search"); location.reload(); return r; }, "Padrão restaurado.")}>Restaurar padrão</Button>
      </div>
    </form>
  );
}

const PESOS: [keyof Weights, string, string][] = [
  ["cargo", "Cargo", "Título dentro dos cargos que você busca"],
  ["nivel", "Nível", "Pleno/Sênior vs. júnior ou liderança; anos pedidos"],
  ["formato", "Formato e local", "Remoto, ou presencial/híbrido nas suas cidades"],
  ["competencias", "Competências", "Requisitos citados que estão no seu currículo"],
  ["dominio", "Segmento", "Fintech, healthtech, SaaS — onde você já trabalhou"],
  ["idioma", "Idioma", "Inglês/alemão/espanhol pedidos vs. os seus"],
];

export function FormPesos({ w }: { w: Weights }) {
  const [v, setV] = useState(w);
  const s = useSave();
  const total = Object.values(v).reduce((a, b) => a + b, 0);
  return (
    <form className="space-y-3 px-4 py-4" onSubmit={(e) => { e.preventDefault(); s.run(() => salvarPesos(v), "Pesos salvos. Os scores já foram recalculados."); }}>
      {PESOS.map(([k, l, h]) => (
        <div key={k} className="grid items-center gap-x-4 sm:grid-cols-[180px_1fr_56px]">
          <label htmlFor={`w-${k}`} className="text-sm font-medium">{l}<span className="block text-xs font-normal text-fg-3">{h}</span></label>
          <input id={`w-${k}`} type="range" min={0} max={50} step={1} value={v[k]} onChange={(e) => (setV((x) => ({ ...x, [k]: Number(e.target.value) })), s.setMsg(null))} className="accent-[var(--accent)]" />
          <span className="tnum text-right text-sm">{total ? Math.round((v[k] / total) * 100) : 0}%</span>
        </div>
      ))}
      <p className="text-xs text-fg-3">A porcentagem mostra o peso relativo de cada critério.</p>
      {s.msg && <Notice tone={s.msg.ok ? "positive" : "negative"}>{s.msg.text}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={s.pending}>Salvar e recalcular</Button>
        <Button disabled={s.pending} onClick={() => s.run(async () => { const r = await restaurar("weights"); location.reload(); return r; }, "Padrão restaurado.")}>Restaurar padrão</Button>
      </div>
    </form>
  );
}

export function Sugestoes({ sug }: { sug: Suggestion[] }) {
  const [pending, start] = useTransition();
  const [feitas, setFeitas] = useState<string[]>([]);
  if (sug.length === 0) return <p className="mt-1 text-sm text-fg-2">Nenhuma por enquanto. Aparecem quando um padrão se repete em pelo menos 3 vagas que você não quis.</p>;
  return (
    <ul className="mt-2 space-y-2">
      {sug.map((s) => (
        <li key={s.id} className="rounded-md border border-border px-3 py-2 text-sm">
          <p className="text-fg-2">{s.text}</p>
          {s.action && (
            <div className="mt-2">
              {feitas.includes(s.id) ? <span className="text-xs text-positive">Aplicado.</span> : (
                <Button size="sm" disabled={pending} onClick={() => start(async () => { const r = await aplicarSugestao(s.action!); if (r.ok) setFeitas((f) => [...f, s.id]); })}>Aplicar</Button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TestarConexao() {
  const [pending, start] = useTransition();
  const [r, setR] = useState<McpStatus | null>(null);
  return (
    <div>
      <Button disabled={pending} onClick={() => start(async () => setR(await testarConexao()))}>{pending ? "Testando…" : "Testar conexão"}</Button>
      <p className="mt-1 text-xs text-fg-3">Só conecta e lista as ferramentas do servidor; não abre o LinkedIn.</p>
      {r && (
        <div className={cx("mt-2")}>
          {!r.configured ? <Notice tone="warning">Não configurado.</Notice> : r.ok ? (
            <Notice tone={r.hasSearch && r.hasDetails ? "positive" : "warning"} title={r.hasSearch && r.hasDetails ? "Conectado" : "Conectado, mas faltam ferramentas"}>
              Ferramentas disponíveis: {r.tools.join(", ")}. {!r.hasSearch && "Falta search_jobs. "}{!r.hasDetails && "Falta get_job_details."}
              {" "}O login no LinkedIn só é verificado na primeira busca.
            </Notice>
          ) : <Notice tone="negative" title="Falhou">{r.error}</Notice>}
        </div>
      )}
    </div>
  );
}
