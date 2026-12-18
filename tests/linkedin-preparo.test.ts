import { describe, expect, it } from "vitest";
import { analisar } from "@/lib/analise";
import { aterrar } from "@/lib/aterrar";
import { explainMcpError } from "@/lib/linkedin/errors";
import { buildQueries, collectSearchEntries, foraDaJanela, idadeEmDias, searchArgs, searchKeywords, skipReason, toJob } from "@/lib/linkedin/parse";
import { curriculoAts, mensagem, sugestoes } from "@/lib/preparo";
import { computeSignals, preferenceAdjustment, suggestAdjustments } from "@/lib/sinais";
import { CFG, PERFIL, W, job } from "./fixtures";

describe("LinkedIn MCP (parse)", () => {
  it("monta consultas remoto + cidades presenciais", () => {
    const qs = buildQueries(CFG);
    expect(qs).toHaveLength(CFG.titles.length * (CFG.remote_locations.length + CFG.onsite_locations.length));
    expect(searchArgs(qs[0], CFG)).toMatchObject({ work_type: "remote", sort_by: "date", experience_level: "associate,mid_senior" });
  });
  it("põe local e formato no texto da busca (o LinkedIn ignora os filtros)", () => {
    expect(searchKeywords({ keywords: "UX Designer", location: "Worldwide", work_type: "remote", mode: "remote" })).toBe("UX Designer remote");
    expect(searchKeywords({ keywords: "UX Designer", location: "Brasil", work_type: "remote", mode: "remote" })).toBe("UX Designer remote in Brasil");
    expect(searchKeywords({ keywords: "UX Designer", location: "Curitiba, Paraná, Brasil", work_type: "on_site,hybrid", mode: "onsite" })).toBe("UX Designer in Curitiba");
  });
  it("confere a janela de datas", () => {
    expect(idadeEmDias("3 months ago")).toBe(90);
    expect(idadeEmDias("Reposted 2 weeks ago")).toBe(14);
    expect(idadeEmDias("")).toBeNull();
    expect(foraDaJanela("3 months ago", CFG)).toBe(CFG.date_posted !== undefined);
    expect(foraDaJanela("1 day ago", CFG)).toBe(false);
    expect(foraDaJanela("", CFG)).toBe(false);
  });
  it("junta páginas e ids sem repetir", () => {
    const e = collectSearchEntries({ sections: { page_1: { jobs: [{ job_id: "1", title: "A" }, { job_id: "1", title: "A" }] }, page_2: { jobs: [{ job_url: "https://www.linkedin.com/jobs/view/2/", title: "B" }] } }, job_ids: ["1", "3"] });
    expect(e.map((x) => x.job_id)).toEqual(["1", "2", "3"]);
  });
  it("ignora júnior e títulos fora da área", () => {
    expect(skipReason("Product Designer Júnior", CFG)).toMatch(/excluído/);
    expect(skipReason("Backend Engineer", CFG)).toMatch(/fora/);
    expect(skipReason("Senior Product Designer", CFG)).toBeNull();
  });
  it("sem detalhes, não inventa descrição", () => {
    const j = toJob({ job_id: "9", title: "Product Designer", company: "X", location: "Brasil", insight: "", metadata: "" }, null, buildQueries(CFG)[0]);
    expect(j.description).toBe("");
    expect(j.details_loaded).toBe(0);
    expect(j.work_model).toBe(""); // formato não informado: não deduz pelo filtro
    expect(toJob({ job_id: "9", title: "Product Designer", company: "X", location: "Brazil (Remote)", insight: "", metadata: "" }, null, null).work_model).toBe("remote");
  });
  it("traduz erros do servidor", () => {
    expect(explainMcpError("[search_jobs] Authentication required. Please run --login")).toMatch(/--login/);
    expect(explainMcpError("LinkedIn rate limit detected")).toMatch(/5 minutos/);
  });
});

describe("preparação", () => {
  const vaga = job({ description: "Fintech de pagamentos. Figma, design system, Miro e React. Mostre métricas de impacto e portfólio." });
  const a = analisar(vaga, PERFIL, CFG, W);

  it("currículo ATS só tem competências do perfil", () => {
    const cv = curriculoAts(PERFIL, vaga, a);
    expect(cv).toContain("# Ana Teste");
    expect(cv).toContain("[telefone]");
    expect(cv).not.toMatch(/Miro|React/);
    expect(cv.indexOf("Figma")).toBeLessThan(cv.indexOf("Maze"));
    // projeto de fintech sobe para o topo
    const exp = cv.slice(cv.indexOf("### Banco X"));
    expect(exp.indexOf("Implementação do Pix")).toBeLessThan(exp.indexOf("Onboarding de novos clientes"));
  });
  it("currículo ignora competências do Claude fora do perfil", () => {
    const cv = curriculoAts(PERFIL, vaga, a, { competencias: ["React", "Figma"] });
    expect(cv).not.toContain("React");
  });
  it("sugestões marcam lacunas sem incluí-las", () => {
    const s = sugestoes(PERFIL, vaga, a);
    expect(s.some((x) => x.tipo === "lacuna" && x.texto.includes("Miro") && x.texto.includes("não confirmados"))).toBe(true);
    expect(s.some((x) => x.tipo === "destacar" && x.texto.includes("Banco X"))).toBe(true);
  });
  it("mensagem usa os textos de mensagem_modelo do perfil, ou uma versão genérica", () => {
    expect(mensagem(PERFIL, vaga, a)).toContain("Sou Product Designer");
    const comModelo = { ...PERFIL, mensagem_modelo: { apresentacao_pt: "Sou designer de teste", resultado_pt: "Resultado real.", agradecimento_pt: "Valeu!" } };
    const m = mensagem(comModelo, vaga, a);
    expect(m).toContain("Sou designer de teste");
    expect(m).toContain("Resultado real.");
    expect(m).toContain("Valeu!");
  });
  it("mensagem não inventa nome de recrutador e traz o portfólio", () => {
    const m = mensagem(PERFIL, vaga, a);
    expect(m.startsWith("Olá!")).toBe(true);
    expect(m).toContain(PERFIL.portfolio);
  });
  it("guarda anti-invenção descarta números que não estão no perfil", () => {
    const r = aterrar({ sugestoes: [], resumo: "Aumentei a conversão em 40%.", competencias: ["Figma", "Miro"], mensagem: "Reduzi 30% do tempo de cadastro." }, PERFIL);
    expect(r.resumo).toBe("");
    expect(r.mensagem).toContain("30%");
    expect(r.competencias).toEqual(["Figma"]);
  });
});

describe("preferências", () => {
  const f = (verdict: "relevante" | "irrelevante" | "descartada", title: string, work_model = "remote") => ({ verdict, title, company: "", work_model, level: "", dominios: [], has_salary: false });
  it("sinais exigem repetição e viram sugestão só com 3+ negativos", () => {
    const rows = [f("irrelevante", "Lead Product Designer"), f("irrelevante", "Design Lead"), f("descartada", "Lead UX Designer"), f("relevante", "Product Designer")];
    const s = computeSignals(rows);
    const lead = s.find((x) => x.label.includes("Lead"))!;
    expect(lead.direction).toBe("down");
    expect(preferenceAdjustment({ title: "Lead Designer", company: "", work_model: "remote", level: "", dominios: [], has_salary: false }, s).delta).toBeLessThan(0);
    expect(suggestAdjustments(s, CFG).some((x) => x.action?.kind === "exclude_term" && x.action.value === "Lead")).toBe(true);
  });
  it("uma marcação só não gera sinal", () => {
    expect(computeSignals([f("irrelevante", "Lead Product Designer")])).toEqual([]);
  });
});
