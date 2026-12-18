import { beforeEach, describe, expect, it } from "vitest";
import { useMemoryDb, get, all } from "@/lib/db";
import { tituloBase, urlKey } from "@/lib/texto";
import { detectarNivel } from "@/lib/analise";
import { existeVariacaoPorCidade, insertJob, markSent, moveStage, registerManual, setFeedback, startPreparing, updateApplication, findDuplicate } from "@/lib/vagas";
import type { Application } from "@/lib/tipos";

const base = { source: "linkedin" as const, url: "https://www.linkedin.com/jobs/view/123/", title: "Product Designer", company: "ACME", location: "Remoto", work_model: "remote" as const, description: "x", salary: "" };

describe("links", () => {
  it("normaliza links do LinkedIn e de outros sites", () => {
    expect(urlKey("https://br.linkedin.com/jobs/view/product-designer-at-acme-4012345678?trk=abc")).toBe("linkedin.com/jobs/view/4012345678");
    expect(urlKey("https://www.linkedin.com/jobs/search/?currentJobId=4012345678")).toBe("linkedin.com/jobs/view/4012345678");
    expect(urlKey("https://www.empresa.com/vagas/designer/?utm=1#x")).toBe("empresa.com/vagas/designer");
    expect(urlKey("")).toBeNull();
  });
});

describe("dados", () => {
  beforeEach(() => useMemoryDb());

  it("não duplica vaga (mesmo link ou mesmo título+empresa+local)", () => {
    const a = insertJob(base);
    const b = insertJob({ ...base, url: "https://br.linkedin.com/jobs/view/123?trk=x" });
    const c = insertJob({ ...base, url: "https://outro.site/vaga", title: "Product  designer" });
    expect(a.created).toBe(true);
    expect(b).toEqual({ id: a.id, created: false });
    expect(c).toEqual({ id: a.id, created: false });
    expect(all("SELECT id FROM jobs")).toHaveLength(1);
    expect(findDuplicate({ ...base, url: "", company: "Outra" })).toBeNull();
  });

  it("vaga publicada uma vez por cidade conta como a mesma", () => {
    expect(tituloBase("Senior Product Designer, Design Systems (Remote, Fortaleza)")).toBe("Senior Product Designer, Design Systems");
    expect(tituloBase("Product Designer (UX/UI)")).toBe("Product Designer (UX/UI)");
    const desc = "Descrição longa e idêntica da vaga. ".repeat(10);
    const a = insertJob({ ...base, url: "https://www.linkedin.com/jobs/view/501/", title: "Designer (Remote, Rio)", location: "Brazil", description: desc });
    const b = insertJob({ ...base, url: "https://www.linkedin.com/jobs/view/502/", title: "Designer (Remote, Recife)", location: "Brazil", description: desc });
    expect(b.created).toBe(false);
    expect(b.id).toBe(a.id);
    expect(existeVariacaoPorCidade("Designer (Remote, Natal)", base.company)).toBe(true);
    expect(existeVariacaoPorCidade("Designer", base.company)).toBe(false);
  });
  it("semi sênior é pleno", () => {
    expect(detectarNivel("Semi Senior UI Designer")).toBe("Pleno");
    expect(detectarNivel("Senior UI Designer")).toBe("Sênior");
  });
  it("preparar → marcar enviada → mover no kanban, com histórico", () => {
    const { id } = insertJob(base);
    startPreparing(id);
    expect(get<Application>("SELECT * FROM applications WHERE job_id = ?", id)!.stage).toBe("preparando");
    markSent(id, "2026-12-15T15:00:00.000Z");
    moveStage(id, "entrevista");
    updateApplication(id, { next_action: "Follow-up", next_action_at: "2026-12-18T15:00:00.000Z", notes: "ok" });
    const a = get<Application>("SELECT * FROM applications WHERE job_id = ?", id)!;
    expect(a.stage).toBe("entrevista");
    expect(a.applied_at).toBe("2026-12-15T15:00:00.000Z");
    expect(a.next_action).toBe("Follow-up");
    expect(all<{ to_stage: string }>("SELECT to_stage FROM stage_history WHERE job_id = ? ORDER BY id", id).map((r) => r.to_stage)).toEqual(["preparando", "enviada", "entrevista"]);
  });

  it("candidatura registrada à mão fica marcada como manual", () => {
    const id = registerManual({ ...base, url: "", company: "Beta" }, { stage: "enviada", priority: "alta", applied_at: "2026-12-10T15:00:00.000Z" });
    const a = get<Application>("SELECT * FROM applications WHERE job_id = ?", id)!;
    expect(a.registered_manually).toBe(1);
    expect(get<{ source: string }>("SELECT source FROM jobs WHERE id = ?", id)!.source).toBe("manual");
  });

  it("feedback: marcar, trocar e desmarcar", () => {
    const { id } = insertJob(base);
    setFeedback(id, "irrelevante", "Senioridade errada");
    setFeedback(id, "relevante");
    expect(get<{ verdict: string }>("SELECT verdict FROM feedback WHERE job_id = ?", id)!.verdict).toBe("relevante");
    setFeedback(id, null);
    expect(get("SELECT * FROM feedback WHERE job_id = ?", id)).toBeUndefined();
  });
});
