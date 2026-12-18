import { describe, expect, it } from "vitest";
import { gupyJobUrl, gupySkipReason, gupyTerms, gupyText, gupyToJob, type GupyJob } from "../lib/gupy/parse";
import { CFG } from "./fixtures";

const AGORA = new Date("2026-12-17T12:00:00Z");
const g = (p: Partial<GupyJob> = {}): GupyJob => ({
  id: 1, name: "Product Designer Sênior", careerPageName: "Empresa X", type: "vacancy_type_effective",
  publishedDate: "2026-12-10T10:00:00Z", workplaceType: "remote", city: "", state: "",
  jobUrl: "https://empresax.gupy.io/jobs/123?jobBoardSource=gupy_portal", description: "<p>Olá&nbsp;mundo</p><ul><li>Figma</li></ul>", ...p,
});

describe("Gupy", () => {
  it("monta termos sem repetir", () => {
    const t = gupyTerms(CFG);
    expect(t).toContain("Product Designer");
    expect(t).toContain("Designer de Produto");
    expect(new Set(t.map((x) => x.toLowerCase())).size).toBe(t.length);
  });
  it("tira o rastreio do link", () => expect(gupyJobUrl(g())).toBe("https://empresax.gupy.io/jobs/123"));
  it("converte HTML em texto", () => expect(gupyText(g().description)).toBe("Olá mundo\n\n- Figma"));
  it("decodifica acentos em HTML", () => expect(gupyText("<p>A Alura &eacute; a maior; educa&ccedil;&atilde;o &#233; &#xE9;</p>")).toBe("A Alura é a maior; educação é é"));
  it("aceita remoto relevante e recente", () => expect(gupySkipReason(g(), CFG, AGORA)).toBeNull());
  it("ignora júnior, estágio e banco de talentos", () => {
    expect(gupySkipReason(g({ name: "Product Designer Júnior" }), CFG, AGORA)).not.toBeNull();
    expect(gupySkipReason(g({ type: "vacancy_type_internship" }), CFG, AGORA)).toBe("estágio");
    expect(gupySkipReason(g({ name: "Banco de Talentos - Product Designer" }), CFG, AGORA)).toBe("banco de talentos");
  });
  it("ignora vaga antiga ou encerrada", () => {
    expect(gupySkipReason(g({ publishedDate: "2026-10-01T00:00:00Z" }), CFG, AGORA)).toBe("publicada há muito tempo");
    expect(gupySkipReason(g({ applicationDeadline: "2026-12-01T00:00:00Z" }), CFG, AGORA)).toBe("inscrições encerradas");
  });
  it("presencial só nas cidades aceitas", () => {
    expect(gupySkipReason(g({ workplaceType: "hybrid", city: "Curitiba", state: "Paraná" }), CFG, AGORA)).toBeNull();
    expect(gupySkipReason(g({ workplaceType: "on-site", city: "São Paulo" }), CFG, AGORA)).toBe("local fora das preferências");
  });
  it("converte sem inventar campos", () => {
    const j = gupyToJob(g(), "Product Designer");
    expect(j).toMatchObject({ title: "Product Designer Sênior", company: "Empresa X", work_model: "remote", location: "Brasil", posted_text: "em 10/12/2026" });
    expect(j.applicant_info).toBe("");
  });
});
