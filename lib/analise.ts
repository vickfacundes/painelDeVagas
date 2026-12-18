import type { SearchConfig, Weights } from "./config";
import { anosEmProduto, anosTotais, type Perfil } from "./perfil";
import { DOMINIOS, dominiosIn, has, skillsIn, temSkill } from "./taxonomia";
import { norm } from "./texto";
import type { Job, Veredito, WorkModel } from "./tipos";

/**
 * Análise de compatibilidade — explicável, sem IA, sempre recalculada.
 * Cada critério dá uma nota de 0 a 1 ou fica "não informado" (sai da conta, não pesa contra).
 * Score = média ponderada dos critérios informados × 100. É uma estimativa, não uma garantia.
 */

export type CriterioKey = keyof Weights;
export const CRITERIO_LABEL: Record<CriterioKey, string> = {
  cargo: "Cargo",
  nivel: "Nível",
  formato: "Formato e local",
  competencias: "Competências",
  dominio: "Segmento",
  idioma: "Idioma",
};

export type Criterio = { key: CriterioKey; label: string; weight: number; score: number | null; detail: string };
export type Atende = { item: string; evidencia: string };
export type Analise = {
  base: number;
  score: number;
  ajuste: { delta: number; reasons: string[] };
  criterios: Criterio[];
  atende: Atende[];
  lacunas: string[];
  naoInformado: string[];
  bloqueios: string[];
  veredito: Veredito;
  justificativa: string;
  poucaInfo: boolean;
  dominios: string[];
};

export { VEREDITO_LABEL } from "./tipos";

type JobLike = Pick<Job, "title" | "level" | "company" | "location" | "work_model" | "description" | "salary">;

// ── nível ──────────────────────────────────────────────────────
export type Nivel = "Júnior" | "Pleno" | "Sênior" | "Pleno/Sênior" | "Especialista" | "Staff/Liderança" | "";

export function detectarNivel(title: string, description = ""): Nivel {
  const fromText = (t: string): Nivel => {
    const s = norm(t).replace(/\bsemi[- ]?senior\b/g, "pleno");
    if (/\b(staff|principal|lead|lider|head|manager|gerente|coordenador|coordenadora|director|diretor|diretora)\b/.test(s)) return "Staff/Liderança";
    const jr = /\b(junior|jr|estagio|estagiario|estagiaria|intern|internship|trainee|entry level)\b/.test(s);
    const pl = /\b(pleno|mid level|mid-level|middle)\b/.test(s);
    const sr = /\b(senior|sr|iii)\b/.test(s);
    if (pl && sr) return "Pleno/Sênior";
    if (sr) return "Sênior";
    if (pl) return "Pleno";
    if (jr) return "Júnior";
    if (/\b(especialista|specialist)\b/.test(s)) return "Especialista";
    return "";
  };
  const t = fromText(title);
  if (t) return t;
  // na descrição, só termos explícitos de nível (evita "trabalhar com devs seniores")
  const d = norm(description);
  if (/\b(nivel|level|vaga|posicao|position)\s*:?\s*(senior|sr)\b|\bsenior (product|ux|ui) designer\b/.test(d)) return "Sênior";
  if (/\b(nivel|level|vaga|posicao|position)\s*:?\s*pleno\b|\bproduct designer pleno\b/.test(d)) return "Pleno";
  return "";
}

export function anosPedidos(description: string): number | null {
  const d = norm(description);
  const nums: number[] = [];
  for (const m of d.matchAll(/(?:minimo de |pelo menos |at least |mais de )?(\d{1,2})\s*\+?\s*(?:anos|years|yrs)\b/g)) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 15) nums.push(n);
  }
  return nums.length ? Math.max(...nums) : null;
}

// ── formato ────────────────────────────────────────────────────
function cidade(l: string) {
  return norm(l.split(",")[0] ?? "");
}
const RESTRICAO_PAIS = /(must|need to|required to) (be )?(based|located|reside|live) in|only (candidates|applicants) (in|from|based)|(us|usa|eu|uk)[- ]only|resid(ir|ente|encia) (em|no|na) (portugal|eua|estados unidos|europa)|work authorization|authorized to work in/;

function avaliarFormato(job: JobLike, cfg: SearchConfig): { score: number | null; detail: string; bloqueio?: string } {
  const loc = norm(job.location);
  const desc = norm(job.description);
  let wm: WorkModel = job.work_model;
  if (!wm) {
    if (/\b(remoto|remote|home office|anywhere)\b/.test(`${loc} ${desc}`)) wm = "remote";
    else if (/\b(hibrido|hybrid)\b/.test(`${loc} ${desc}`)) wm = "hybrid";
    else if (/\b(presencial|on-site|onsite)\b/.test(`${loc} ${desc}`)) wm = "onsite";
  }
  if (wm === "remote") {
    if (RESTRICAO_PAIS.test(desc)) return { score: 0.5, detail: "Remoto, mas a descrição restringe país/autorização de trabalho — confira se aceita quem está no Brasil." };
    return { score: 1, detail: "Remoto — dentro do que você busca." };
  }
  if (wm === "hybrid" || wm === "onsite") {
    const ok = cfg.onsite_locations.some((l) => cidade(l) && loc.includes(cidade(l)));
    const tipo = wm === "hybrid" ? "Híbrido" : "Presencial";
    if (ok) return { score: 1, detail: `${tipo} em ${job.location} — uma das cidades que você aceita.` };
    if (!loc) return { score: null, detail: `${tipo}, mas a cidade não foi informada.` };
    return { score: 0, detail: `${tipo} em ${job.location} — fora das cidades que você aceita.`, bloqueio: `${tipo} fora de ${cfg.onsite_locations.map((l) => l.split(",")[0]).join(", ") || "das cidades configuradas"}` };
  }
  return { score: null, detail: "Formato de trabalho não informado." };
}

// ── idioma ─────────────────────────────────────────────────────
const EN_WORDS = /\b(the|and|with|you|our|will|experience|team|we are|looking for|requirements|responsibilities)\b/g;
const PT_WORDS = /\b(voce|com|para|nossa|nosso|experiencia|equipe|time|requisitos|responsabilidades|vaga)\b/g;

function avaliarIdioma(job: JobLike, p: Perfil): { score: number | null; detail: string; bloqueio?: string; lacuna?: string } {
  const d = norm(job.description);
  if (!d) return { score: null, detail: "Sem descrição para checar idioma." };
  const nivelDe = (idioma: string) => p.idiomas.find((i) => norm(i.idioma) === norm(idioma))?.nivel ?? "";
  const opcional = (lang: string) => new RegExp(`${lang}[^.\\n]{0,40}(diferencial|desejavel|plus|nice to have|bonus)|(diferencial|desejavel|plus|nice to have|bonus)[^.\\n]{0,40}${lang}`).test(d);
  if (/\b(espanhol|spanish)\b/.test(d) && !opcional("(espanhol|spanish)") && !nivelDe("Espanhol")) {
    return { score: 0, detail: "Pede espanhol — não está no seu currículo.", lacuna: "Espanhol (pedido na vaga; não está no seu currículo)" };
  }
  const emIngles = (d.match(EN_WORDS)?.length ?? 0) > (d.match(PT_WORDS)?.length ?? 0) * 2 && d.length > 300;
  const pedeIngles = /\b(ingles|english)\b/.test(d) && !opcional("(ingles|english)");
  if (pedeIngles || emIngles) {
    const n = nivelDe("Inglês");
    return n ? { score: 1, detail: `${emIngles ? "Vaga escrita em inglês" : "Pede inglês"} — você tem inglês ${n}.` } : { score: 0.3, detail: "Pede inglês — nível não informado no seu perfil." };
  }
  if (/\b(alemao|german)\b/.test(d) && !opcional("(alemao|german)")) {
    const n = nivelDe("Alemão");
    return { score: n ? 0.7 : 0, detail: n ? `Pede alemão — você tem alemão ${n}; confira o nível exigido.` : "Pede alemão." };
  }
  return { score: null, detail: "A vaga não fala de idioma." };
}

// ── cargo ──────────────────────────────────────────────────────
function avaliarCargo(title: string, cfg: SearchConfig): { score: number; detail: string } {
  const t = norm(title).replace(/[^a-z0-9/ ]+/g, " ");
  const alvo = cfg.titles.map((x) => norm(x).replace(/[^a-z0-9/ ]+/g, " ").trim()).filter(Boolean);
  if (alvo.some((a) => t.includes(a)) || /\b(ui\/?ux|ux\/?ui|ui ux|ux ui) designer\b|designer de produto|product design\b/.test(t))
    return { score: 1, detail: "Título dentro dos cargos que você busca." };
  if (/\bux research|pesquisador/.test(t)) return { score: 0.4, detail: "Cargo focado em pesquisa — relacionado, mas não é o foco que você busca." };
  if (/\b(designer|ux|ui|design)\b/.test(t)) return { score: 0.6, detail: "Cargo de design relacionado, fora dos títulos que você busca." };
  return { score: 0.1, detail: "Título fora da área de design de produto." };
}

// ── evidência no currículo ────────────────────────────────────
function evidencia(label: string, termos: string[], p: Perfil): string {
  const empresas = p.experiencias.filter((e) => has(norm([e.cargo, e.area, ...e.atividades, ...e.projetos].join(" ")), [...termos, norm(label)])).map((e) => e.empresa);
  return empresas.length ? `no CV: ${empresas.join(", ")}` : "declarado no seu perfil";
}

// ── análise ────────────────────────────────────────────────────
export function analisar(job: JobLike, p: Perfil, cfg: SearchConfig, weights: Weights, ajuste: { delta: number; reasons: string[] } = { delta: 0, reasons: [] }): Analise {
  const crit: Criterio[] = [];
  const atende: Atende[] = [];
  const lacunas: string[] = [];
  const bloqueios: string[] = [];
  const naoInformado: string[] = [];
  const desc = norm(job.description);
  const add = (key: CriterioKey, score: number | null, detail: string) => crit.push({ key, label: CRITERIO_LABEL[key], weight: Math.max(0, weights[key] ?? 0), score, detail });

  // cargo
  const cargo = avaliarCargo(job.title, cfg);
  add("cargo", cargo.score, cargo.detail);
  if (cargo.score === 1) atende.push({ item: `Cargo: ${job.title}`, evidencia: `você busca ${p.objetivo.join(", ")}` });

  // nível
  const nivel = (job.level as Nivel) || detectarNivel(job.title, job.description);
  const anosVaga = anosPedidos(job.description);
  const meus = anosEmProduto(p);
  let nScore: number | null = null;
  let nDetail = "Nível não informado na vaga.";
  if (nivel === "Júnior") {
    nScore = 0;
    nDetail = "Vaga júnior — abaixo do seu nível.";
    bloqueios.push("Vaga júnior");
  } else if (nivel === "Staff/Liderança") {
    nScore = 0.4;
    nDetail = "Cargo Staff/liderança — acima do nível das suas experiências (Pleno e Sênior).";
    lacunas.push("Nível Staff/liderança (suas experiências são Pleno e Sênior)");
  } else if (nivel) {
    nScore = 1;
    const seniores = p.experiencias.filter((e) => /s[eê]nior/i.test(e.cargo)).map((e) => e.empresa);
    nDetail = `${nivel} — compatível com sua experiência.`;
    atende.push({ item: `Nível ${nivel}`, evidencia: seniores.length ? `Product Designer Sênior em ${seniores.join(" e ")}` : "suas experiências" });
  }
  if (anosVaga !== null) {
    if (anosVaga > meus + 1) {
      nScore = (nScore ?? 1) * 0.5;
      nDetail += ` Pede ${anosVaga}+ anos; seu CV soma ~${meus} anos como Product Designer.`;
      const outros = Math.round((anosTotais(p) - meus) * 10) / 10;
      lacunas.push(`Tempo de experiência: a vaga pede ${anosVaga}+ anos; seu CV mostra ~${meus} anos como Product Designer${outros > 0 ? ` (mais ~${String(outros).replace(".", ",")} ano${outros >= 2 ? "s" : ""} em outros cargos)` : ""}`);
    } else {
      nScore = nScore ?? 1;
      nDetail += ` Pede ${anosVaga}+ anos; você tem ~${meus} como Product Designer.`;
      atende.push({ item: `${anosVaga}+ anos de experiência`, evidencia: `~${meus} anos como Product Designer` });
    }
  }
  add("nivel", nScore, nDetail.trim());
  if (nScore === null) naoInformado.push("Nível / senioridade");

  // formato
  const f = avaliarFormato(job, cfg);
  add("formato", f.score, f.detail);
  if (f.bloqueio) bloqueios.push(f.bloqueio);
  if (f.score === null) naoInformado.push(job.location ? "Formato de trabalho" : "Formato e localização");

  // competências
  if (!desc) {
    add("competencias", null, "Sem descrição da vaga: não dá para comparar competências.");
    naoInformado.push("Descrição da vaga (requisitos)");
  } else {
    const pedidas = skillsIn(desc);
    const tem = pedidas.filter((s) => temSkill(s, p.competencias));
    const falta = pedidas.filter((s) => !temSkill(s, p.competencias));
    for (const s of tem) atende.push({ item: s.label, evidencia: evidencia(s.label, s.termos, p) });
    for (const s of falta) lacunas.push(`${s.label} (citado na vaga; não aparece no seu currículo)`);
    if (!pedidas.length) add("competencias", null, "A descrição não cita competências que o app reconhece.");
    else add("competencias", tem.length / pedidas.length, `Você tem ${tem.length} de ${pedidas.length} competências citadas${falta.length ? `; faltam ${falta.map((s) => s.label).join(", ")}` : ""}.`);
  }

  // segmento
  const doms = desc || job.company ? dominiosIn(norm(`${job.title} ${job.company} ${job.description}`)) : [];
  const meusDoms = new Set(p.dominios.map(norm));
  const emComum = doms.filter((d) => meusDoms.has(norm(d)));
  if (!doms.length) {
    add("dominio", null, "Segmento não identificado.");
    naoInformado.push("Segmento da empresa");
  } else if (emComum.length) {
    add("dominio", 1, `Segmento ${emComum.join(", ")} — onde você já trabalhou.`);
    for (const d of emComum) atende.push({ item: `Segmento ${d}`, evidencia: evidencia(d, DOMINIOS.find((x) => x.label === d)?.termos ?? [], p) });
  } else {
    add("dominio", 0.4, `Segmento ${doms.join(", ")} — novo para você (não impede).`);
  }

  // idioma
  const idi = avaliarIdioma(job, p);
  add("idioma", idi.score, idi.detail);
  if (idi.lacuna) lacunas.push(idi.lacuna);
  if (idi.score === 0 && idi.lacuna) bloqueios.push("Idioma exigido que você não tem");
  if (idi.score !== null && idi.score >= 0.7) atende.push({ item: "Idioma", evidencia: idi.detail.split(" — ")[1] ?? idi.detail });

  if (!job.salary.trim()) naoInformado.push("Salário");

  const informed = crit.filter((c) => c.score !== null && c.weight > 0);
  const totalW = crit.reduce((a, c) => a + c.weight, 0) || 1;
  const infW = informed.reduce((a, c) => a + c.weight, 0);
  const base = infW ? Math.round((informed.reduce((a, c) => a + c.weight * (c.score as number), 0) / infW) * 100) : 0;
  const score = Math.max(0, Math.min(100, base + ajuste.delta));
  // sem requisitos comparáveis, a análise é parcial: nunca vira "Merece atenção"
  const poucaInfo = infW / totalW < 0.5 || crit.find((c) => c.key === "competencias")?.score === null;

  const veredito: Analise["veredito"] = bloqueios.length ? "baixa" : score >= 75 && !poucaInfo ? "atencao" : score >= 55 ? "olhar" : "baixa";
  const justificativa = justificar({ veredito, bloqueios, crit, atende, lacunas, poucaInfo });

  return { base, score, ajuste, criterios: crit, atende, lacunas, naoInformado, bloqueios, veredito, justificativa, poucaInfo, dominios: doms };
}

function justificar(a: { veredito: Analise["veredito"]; bloqueios: string[]; crit: Criterio[]; atende: Atende[]; lacunas: string[]; poucaInfo: boolean }) {
  const by = (k: CriterioKey) => a.crit.find((c) => c.key === k)!;
  const partes: string[] = [];
  if (a.bloqueios.length) partes.push(`Ponto que pesa contra: ${a.bloqueios.join("; ").toLowerCase()}.`);
  const fortes = a.crit.filter((c) => c.score !== null && c.score >= 0.9).map((c) => c.label.toLowerCase());
  if (fortes.length) partes.push(`Bate em ${fortes.join(", ")}.`);
  const comp = by("competencias");
  if (comp.score !== null) partes.push(comp.detail);
  const fracos = a.crit.filter((c) => c.score !== null && c.score < 0.5 && c.key !== "competencias").map((c) => c.detail);
  if (fracos.length && !a.bloqueios.length) partes.push(fracos[0]);
  if (a.poucaInfo) partes.push("A vaga tem pouca informação, então a análise é parcial.");
  return partes.join(" ");
}
