import { describe, expect, it } from "vitest";
import { analisar, anosPedidos, detectarNivel } from "@/lib/analise";
import { CFG, PERFIL, W, job } from "./fixtures";

const DESC = `Somos uma fintech de pagamentos. Procuramos Product Designer Sênior para nosso time.
Requisitos: experiência com Figma, design system, prototipação e testes de usabilidade. Conhecimento de Miro e React é diferencial.
Inglês avançado. Pelo menos 5 anos de experiência.`;

describe("nível", () => {
  it("detecta pelo título", () => {
    expect(detectarNivel("Senior Product Designer")).toBe("Sênior");
    expect(detectarNivel("Product Designer Pleno")).toBe("Pleno");
    expect(detectarNivel("UX Designer Jr")).toBe("Júnior");
    expect(detectarNivel("Lead Product Designer")).toBe("Staff/Liderança");
    expect(detectarNivel("Product Designer")).toBe("");
  });
  it("lê anos pedidos", () => {
    expect(anosPedidos("Pelo menos 5 anos de experiência")).toBe(5);
    expect(anosPedidos("8+ years of experience")).toBe(8);
    expect(anosPedidos("sem requisito")).toBeNull();
  });
});

describe("análise", () => {
  it("compara competências e separa lacunas, sem inventar", () => {
    const a = analisar(job({ description: DESC }), PERFIL, CFG, W);
    const itens = a.atende.map((x) => x.item);
    expect(itens).toContain("Figma");
    expect(itens).toContain("Design System");
    expect(a.lacunas.some((l) => l.startsWith("Miro"))).toBe(true);
    expect(a.lacunas.some((l) => l.startsWith("React"))).toBe(true);
    expect(itens).not.toContain("Miro");
    expect(a.dominios).toContain("Fintech");
    expect(a.score).toBeGreaterThan(50);
    expect(a.score).toBeLessThanOrEqual(100);
  });

  it("pede mais anos do que ela tem → lacuna explícita", () => {
    const a = analisar(job({ description: `${DESC}\nMínimo de 9 anos de experiência.` }), PERFIL, CFG, W);
    expect(a.lacunas.some((l) => l.includes("9+ anos"))).toBe(true);
  });

  it("vaga sem descrição: critérios ficam 'não informado' e saem da conta", () => {
    const a = analisar(job({ description: "", company: "Empresa Qualquer" }), PERFIL, CFG, W);
    expect(a.criterios.find((c) => c.key === "competencias")!.score).toBeNull();
    expect(a.naoInformado).toContain("Descrição da vaga (requisitos)");
    expect(a.naoInformado).toContain("Salário");
    expect(a.poucaInfo).toBe(true);
    expect(a.veredito).not.toBe("atencao");
  });

  it("presencial fora das cidades aceitas é bloqueio; em Curitiba passa", () => {
    const sp = analisar(job({ work_model: "onsite", location: "São Paulo, SP", description: DESC }), PERFIL, CFG, W);
    expect(sp.veredito).toBe("baixa");
    expect(sp.bloqueios.length).toBe(1);
    const curitiba = analisar(job({ work_model: "hybrid", location: "Curitiba, Paraná, Brasil", description: DESC }), PERFIL, CFG, W);
    expect(curitiba.criterios.find((c) => c.key === "formato")!.score).toBe(1);
  });

  it("júnior é bloqueio", () => {
    const a = analisar(job({ title: "Product Designer Júnior", description: DESC }), PERFIL, CFG, W);
    expect(a.bloqueios).toContain("Vaga júnior");
    expect(a.veredito).toBe("baixa");
  });

  it("espanhol obrigatório vira lacuna; espanhol diferencial não", () => {
    expect(analisar(job({ description: `${DESC}\nEspanhol fluente.` }), PERFIL, CFG, W).lacunas.some((l) => l.startsWith("Espanhol"))).toBe(true);
    expect(analisar(job({ description: `${DESC}\nEspanhol é diferencial.` }), PERFIL, CFG, W).lacunas.some((l) => l.startsWith("Espanhol"))).toBe(false);
  });

  it("pesos são configuráveis", () => {
    const j = job({ description: DESC });
    const soCargo = analisar(j, PERFIL, CFG, { cargo: 100, nivel: 0, formato: 0, competencias: 0, dominio: 0, idioma: 0 });
    expect(soCargo.score).toBe(100);
  });

  it("ajuste por preferências aparece separado e é limitado", () => {
    const a = analisar(job({ description: DESC }), PERFIL, CFG, W, { delta: -15, reasons: ["x"] });
    expect(a.score).toBe(Math.max(0, a.base - 15));
  });
});
