import { describe, expect, it } from "vitest";
import { inhireDetailSkipReason, inhireJobUrl, inhireListSkipReason, inhireLocation, inhireTenant, inhireToJob, type InhireDetail, type InhireListItem } from "../lib/inhire/parse";
import { CFG } from "./fixtures";

const AGORA = new Date("2026-12-17T12:00:00Z");
const item = (p: Partial<InhireListItem> = {}): InhireListItem => ({ jobId: "abc-123", displayName: "Product Designer Sênior", status: "published", workplaceType: "Remote", location: "BR", ...p });
const det = (p: Partial<InhireDetail> = {}): InhireDetail => ({
  ...item(), tenantName: "Empresa X", contractType: ["CLT"], publishedAt: "2026-07-01T00:00:00Z", lastPublishedAt: "2026-12-01T00:00:00Z",
  description: "<p>Sobre a vaga</p><ul><li>Figma</li></ul>", ...p,
});

describe("InHire", () => {
  it("lê o nome da empresa a partir do link ou do nome", () => {
    expect(inhireTenant("https://Sympla.inhire.app/vagas/123")).toBe("sympla");
    expect(inhireTenant(" talentx ")).toBe("talentx");
  });
  it("monta o link da vaga", () => expect(inhireJobUrl("sympla", "abc")).toBe("https://sympla.inhire.app/vagas/abc"));
  it("traduz o local", () => {
    expect(inhireLocation("BR")).toBe("Brasil");
    expect(inhireLocation("Curitiba, PR, BR")).toBe("Curitiba, PR");
  });
  it("aceita remoto com cargo pesquisado", () => expect(inhireListSkipReason(item(), CFG)).toBeNull());
  it("filtra título, banco de talentos e local", () => {
    expect(inhireListSkipReason(item({ displayName: "Analista Comercial" }), CFG)).not.toBeNull();
    expect(inhireListSkipReason(item({ displayName: "Product Designer Júnior" }), CFG)).not.toBeNull();
    expect(inhireListSkipReason(item({ displayName: "Banco de Talentos | Product Designer" }), CFG)).toBe("banco de talentos");
    expect(inhireListSkipReason(item({ workplaceType: "Hybrid", location: "São Paulo, SP, BR" }), CFG)).toBe("local fora das preferências");
    expect(inhireListSkipReason(item({ workplaceType: "On-site", location: "Curitiba, PR, BR" }), CFG)).toBeNull();
  });
  it("usa a última publicação para a idade", () => {
    expect(inhireDetailSkipReason(det(), CFG, AGORA)).toBeNull();
    expect(inhireDetailSkipReason(det({ lastPublishedAt: "2026-02-13T00:00:00Z", publishedAt: "2025-11-11T00:00:00Z" }), CFG, AGORA)).toBe("publicada há muito tempo");
    expect(inhireDetailSkipReason(det({ description: "<p>Mantemos um banco de talentos ativo para designers.</p>" }), CFG, AGORA)).toBe("banco de talentos");
  });
  it("converte sem inventar campos", () => {
    const j = inhireToJob(det(), "Empresa X");
    expect(j).toMatchObject({ title: "Product Designer Sênior", company: "Empresa X", location: "Brasil", work_model: "remote", posted_text: "em 01/12/2026", applicant_info: "" });
    expect(j.description).toContain("Figma");
    expect(j.meta.badges).toEqual(["CLT"]);
  });
});
