import type { SearchConfig } from "./config";
import { norm } from "./texto";
import { WORK_MODEL_LABEL, type Verdict, type WorkModel } from "./tipos";

/**
 * Aprendizado de preferências — transparente e só sugestivo.
 * Conta quais características aparecem mais nas vagas que você marcou como relevantes
 * do que nas irrelevantes/descartadas (e vice-versa). Nada muda sozinho:
 *  (a) vira um ajuste explicado de até ±15 pontos no score, mostrado separado da análise;
 *  (b) vira sugestões em Preferências, que você aplica ou ignora.
 */

export type JobFeatures = { title: string; company: string; work_model: WorkModel | string; level: string; dominios: string[]; has_salary: boolean };
export type Marked = JobFeatures & { verdict: Verdict };
export type Feature = { key: string; label: string };

const TITLE_TOKENS: [RegExp, string][] = [
  [/product engineer/, "cargo Product Engineer"],
  [/ux\/?ui|ui\/?ux/, "cargo UX/UI"],
  [/\bux designer\b/, "cargo UX Designer"],
  [/product designer|designer de produto/, "cargo Product Designer"],
  [/\blead\b|\blider/, "cargo de liderança (Lead)"],
  [/\bstaff\b|\bprincipal\b/, "cargo Staff/Principal"],
  [/research|pesquisa/, "foco em pesquisa"],
  [/service design|designer de servi/, "Service Design"],
];

export function featuresOf(j: JobFeatures): Feature[] {
  const out: Feature[] = [];
  if (j.work_model) out.push({ key: `wm:${j.work_model}`, label: `formato ${(WORK_MODEL_LABEL[j.work_model as WorkModel] ?? j.work_model).toLowerCase()}` });
  if (j.level) out.push({ key: `lv:${norm(j.level)}`, label: `nível ${j.level}` });
  for (const d of j.dominios) out.push({ key: `dom:${norm(d)}`, label: `segmento ${d}` });
  out.push({ key: `sal:${j.has_salary ? 1 : 0}`, label: j.has_salary ? "salário informado" : "salário não informado" });
  const t = norm(j.title);
  for (const [re, label] of TITLE_TOKENS) if (re.test(t)) out.push({ key: `t:${label}`, label });
  if (j.company) out.push({ key: `co:${norm(j.company)}`, label: `empresa ${j.company}` });
  return out;
}

export type Signal = { key: string; label: string; positive: number; negative: number; weight: number; direction: "up" | "down" };

/** Sinais com pelo menos 2 marcações e inclinação clara (≥ 2/3 de um lado). */
export function computeSignals(rows: Marked[]): Signal[] {
  const acc = new Map<string, { label: string; pos: number; neg: number }>();
  for (const r of rows) {
    for (const f of featuresOf(r)) {
      const a = acc.get(f.key) ?? { label: f.label, pos: 0, neg: 0 };
      if (r.verdict === "relevante") a.pos++;
      else a.neg++;
      acc.set(f.key, a);
    }
  }
  const out: Signal[] = [];
  for (const [key, a] of acc) {
    const n = a.pos + a.neg;
    if (n < 2) continue;
    const lean = (a.pos - a.neg) / n;
    if (Math.abs(lean) < 1 / 3) continue;
    out.push({ key, label: a.label, positive: a.pos, negative: a.neg, weight: Math.round(lean * Math.min(1, n / 4) * 8), direction: lean > 0 ? "up" : "down" });
  }
  return out.sort((x, y) => Math.abs(y.weight) - Math.abs(x.weight) || y.positive + y.negative - (x.positive + x.negative));
}

export function preferenceAdjustment(job: JobFeatures, signals: Signal[]) {
  const map = new Map(signals.map((s) => [s.key, s]));
  const hits = featuresOf(job).map((f) => map.get(f.key)).filter((s): s is Signal => !!s && s.weight !== 0);
  const delta = Math.max(-15, Math.min(15, hits.reduce((a, s) => a + s.weight, 0)));
  return {
    delta,
    reasons: hits.map((s) => `${s.direction === "up" ? "Você costuma marcar como relevante" : "Você costuma marcar como irrelevante ou descartar"}: ${s.label} (${s.positive} relevante, ${s.negative} não)`),
  };
}

export type Suggestion = { id: string; text: string; action: { kind: "exclude_term" | "remove_title" | "disable_onsite"; value: string } | null };

/** Sugestões para Preferências — só aplicadas se você clicar. */
export function suggestAdjustments(signals: Signal[], cfg: SearchConfig): Suggestion[] {
  const out: Suggestion[] = [];
  for (const s of signals.filter((x) => x.direction === "down" && x.negative >= 3)) {
    if (s.key === "t:cargo de liderança (Lead)" && !cfg.exclude_title_terms.some((t) => /lead/i.test(t)))
      out.push({ id: s.key, text: `Você marcou ${s.negative} vagas de liderança como não relevantes. Ignorar títulos com “Lead” nas próximas buscas?`, action: { kind: "exclude_term", value: "Lead" } });
    else if (s.key === "t:cargo Staff/Principal" && !cfg.exclude_title_terms.some((t) => /staff/i.test(t)))
      out.push({ id: s.key, text: `Você marcou ${s.negative} vagas Staff/Principal como não relevantes. Ignorar títulos com “Staff”?`, action: { kind: "exclude_term", value: "Staff" } });
    else if (s.key === "t:cargo Product Engineer" && cfg.titles.some((t) => /product engineer/i.test(t)))
      out.push({ id: s.key, text: `Vagas de Product Engineer foram marcadas como não relevantes ${s.negative} vezes. Tirar “Product Engineer” da busca?`, action: { kind: "remove_title", value: "Product Engineer" } });
    else if ((s.key === "wm:onsite" || s.key === "wm:hybrid") && cfg.onsite_enabled)
      out.push({ id: s.key, text: `Você marcou ${s.negative} vagas no ${s.label} como não relevantes. Parar de buscar presencial/híbrido?`, action: { kind: "disable_onsite", value: "" } });
    else out.push({ id: s.key, text: `Padrão recorrente nas vagas que você não quis: ${s.label} (${s.negative} vezes). Vale revisar suas preferências.`, action: null });
  }
  return out;
}
