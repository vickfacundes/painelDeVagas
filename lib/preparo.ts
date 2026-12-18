import type { Analise } from "./analise";
import { periodo, type Perfil } from "./perfil";
import { DOMINIOS, has, skillsIn, temSkill } from "./taxonomia";
import { norm } from "./texto";
import type { Job } from "./tipos";
import type { Sugestao } from "./vagas";

/**
 * Preparação sem IA (sempre disponível). Regra de ouro: só usa o que está no seu perfil.
 * O currículo é texto simples com marcação mínima, editável na tela:
 *   "# " nome · "## " seção · "### " cargo · "- " item · demais linhas = parágrafo.
 */

export function emIngles(job: Pick<Job, "description">) {
  const d = norm(job.description);
  const en = d.match(/\b(the|and|with|you|our|will|experience|team)\b/g)?.length ?? 0;
  const pt = d.match(/\b(voce|com|para|nossa|nosso|experiencia|equipe|time|vaga)\b/g)?.length ?? 0;
  return d.length > 300 && en > pt * 2;
}

/** Quantos termos que aparecem na vaga também aparecem neste projeto. */
function relevancia(texto: string, termosVaga: string[]) {
  const t = norm(texto);
  return termosVaga.reduce((a, termo) => a + (has(t, [termo]) ? 1 : 0), 0);
}

export function curriculoAts(p: Perfil, job: Job, a: Analise | null, opts: { resumo?: string; competencias?: string[] } = {}): string {
  const d = norm(`${job.title} ${job.description}`);
  const pedidas = skillsIn(d);
  const termosVaga = [...pedidas.flatMap((s) => s.termos), ...DOMINIOS.flatMap((x) => x.termos)].filter((t) => has(d, [t]));
  const minhasPedidas = pedidas.filter((s) => temSkill(s, p.competencias)).map((s) => s.label);
  const ordem = opts.competencias?.length ? opts.competencias : [...minhasPedidas, ...p.competencias.filter((c) => !minhasPedidas.includes(c))];
  // segurança: nada fora das suas competências entra no currículo
  const mine = new Set(p.competencias.map(norm));
  const comps = [...new Set(ordem.filter((c) => mine.has(norm(c)) || minhasPedidas.includes(c)))];

  const cabecalho = [p.email, "[telefone]", p.linkedin, p.portfolio].filter(Boolean).join(" · ");
  const objetivoAlvo = p.objetivo.some((o) => norm(job.title).includes(norm(o))) ? job.title.replace(/\s*[-–|(].*$/, "").trim() : p.objetivo.join(", ");
  const L: string[] = [`# ${p.nome}`, cabecalho, "", "## Objetivo", objetivoAlvo, "", "## Resumo", opts.resumo?.trim() || p.resumo, "", "## Competências", comps.join(" · "), "", "## Experiência profissional"];
  for (const e of p.experiencias) {
    L.push("", `### ${e.empresa} — ${e.cargo} | ${e.area}`, periodo(e));
    for (const at of e.atividades) L.push(`- ${at}`);
    if (e.projetos.length) {
      L.push("Projetos:");
      const ordenados = [...e.projetos].map((x, i) => ({ x, i, r: relevancia(x, termosVaga) })).sort((m, n) => n.r - m.r || m.i - n.i);
      for (const pr of ordenados) L.push(`- ${pr.x}`);
    }
  }
  L.push("", "## Formação acadêmica");
  for (const f of p.formacao) L.push(`- ${f.curso} — ${f.instituicao}, conclusão em ${f.conclusao}`);
  if (p.complementar.length) {
    L.push("", "## Formação complementar");
    for (const c of p.complementar) L.push(`- ${c}`);
  }
  L.push("", "## Idiomas");
  for (const i of p.idiomas.filter((i) => norm(i.idioma) !== "portugues")) L.push(`- ${i.idioma} — ${i.nivel}`);
  return L.join("\n");
}

export function sugestoes(p: Perfil, job: Job, a: Analise | null): Sugestao[] {
  const out: Sugestao[] = [];
  const d = norm(`${job.title} ${job.description}`);
  if (!job.description.trim()) {
    out.push({ tipo: "aviso", texto: "A descrição completa da vaga não foi carregada. As sugestões abaixo são genéricas; abra a vaga original e cole a descrição em “Editar vaga” para uma análise melhor." });
  }
  const pedidas = skillsIn(d);
  for (const s of pedidas.filter((s) => temSkill(s, p.competencias))) {
    const empresas = p.experiencias.filter((e) => has(norm([...e.atividades, ...e.projetos].join(" ")), [...s.termos, norm(s.label)])).map((e) => e.empresa);
    out.push({
      tipo: "destacar",
      texto: empresas.length
        ? `A vaga pede ${s.label}. Você tem isso em ${empresas.join(", ")} — deixe visível nesses trechos, usando as mesmas palavras da vaga, e na lista de competências.`
        : `A vaga pede ${s.label}, que está nas suas competências mas não aparece descrito nas experiências. Se tiver um caso real, vale mencionar onde aplicou.`,
    });
  }
  if (a?.dominios.length) {
    const comuns = a.dominios.filter((x) => p.dominios.map(norm).includes(norm(x)));
    if (comuns.length) out.push({ tipo: "ordem", texto: `Segmento ${comuns.join(", ")}: os projetos desse segmento já sobem para o topo de cada experiência no currículo ATS.` });
  }
  if (/\b(portfolio|portifolio|case studies|cases)\b/.test(d)) out.push({ tipo: "destacar", texto: `A vaga pede portfólio — o link ${p.portfolio} já está no cabeçalho. Escolha 1 ou 2 cases do segmento da vaga para citar na mensagem.` });
  if (/\b(metricas|metrics|resultados|impacto|impact|outcomes|kpis)\b/.test(d)) {
    const numeros = [...new Set([p.resumo, ...p.experiencias.flatMap((e) => [...e.atividades, ...e.projetos])].join(" ").match(/\d+(?:[.,]\d+)?\s?%/g) ?? [])];
    out.push({
      tipo: "destacar",
      texto: numeros.length
        ? `A vaga fala de impacto/métricas: seus resultados com número (${numeros.slice(0, 4).join(", ")}) já estão no CV — mantenha-os visíveis.`
        : "A vaga fala de impacto/métricas: se você tem resultados reais com número, deixe-os visíveis no CV (adicione em data/perfil.json).",
    });
  }
  for (const s of pedidas.filter((s) => !temSkill(s, p.competencias))) {
    const naoConf = p.nao_confirmado.some((n) => norm(n) === norm(s.label));
    out.push({ tipo: "lacuna", texto: `A vaga pede ${s.label}, que não está no seu currículo${naoConf ? " (está na sua lista de itens não confirmados)" : ""}. Não incluí. Se você tem experiência real com isso, adicione em data/perfil.json com o contexto.` });
  }
  if (emIngles(job)) out.push({ tipo: "aviso", texto: "A vaga está em inglês. O modelo sem IA gera o currículo em português; com o Claude configurado, os textos saem em inglês." });
  if (job.salary.trim() === "") out.push({ tipo: "aviso", texto: "Salário não informado na vaga." });
  return out;
}

export function mensagem(p: Perfil, job: Job, a: Analise | null): string {
  const en = emIngles(job);
  const top = (a?.atende ?? []).filter((x) => !/^(Cargo|Nível|Idioma)/.test(x.item)).slice(0, 3).map((x) => x.item.replace(/^Segmento /, en ? "" : "experiência em "));
  const primeiro = p.nome.split(" ")[0];
  const empresa = job.company || (en ? "your company" : "sua empresa");
  const m = p.mensagem_modelo ?? {};
  const cargo = p.objetivo[0] || "Product Designer";
  if (en) {
    const apresentacao = m.apresentacao_en || `I'm a ${cargo}`;
    return [
      "Hi! I hope you're doing well.",
      "",
      `I came across the ${job.title} opening at ${empresa} and I'd love to be considered. ${apresentacao}${top.length ? `, with hands-on experience in ${top.join(", ")}` : ""}.`,
      "",
      ...(m.resultado_en ? [m.resultado_en, ""] : []),
      `Portfolio: ${p.portfolio}`,
      "",
      `Happy to chat whenever works for you. Thank you!`,
      primeiro,
    ].join("\n");
  }
  const apresentacao = m.apresentacao_pt || `Sou ${cargo}`;
  return [
    "Olá! Tudo bem?",
    "",
    `Vi a vaga de ${job.title} na ${empresa} e tenho muito interesse. ${apresentacao}${top.length ? `, com experiência em ${top.join(", ")}` : ""}.`,
    "",
    ...(m.resultado_pt ? [m.resultado_pt, ""] : []),
    `Meu portfólio: ${p.portfolio}`,
    "",
    `Fico à disposição para conversar. ${m.agradecimento_pt || "Agradeço a atenção!"}`,
    primeiro,
  ].join("\n");
}
