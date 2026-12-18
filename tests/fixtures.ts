import type { Perfil } from "@/lib/perfil";
import { DEFAULT_SEARCH, DEFAULT_WEIGHTS } from "@/lib/config";
import type { Job } from "@/lib/tipos";

/** Perfil fictício para testes (o real fica só em data/perfil.json, fora do git). */
export const PERFIL: Perfil = {
  nome: "Ana Teste",
  email: "ana@example.com",
  linkedin: "https://www.linkedin.com/in/exemplo/",
  portfolio: "https://exemplo.com/",
  objetivo: ["Product Designer", "UX/UI Designer"],
  resumo: "Product Designer Sênior com mais de 4 anos em produtos financeiros. Reduzi em 30% o tempo de cadastro.",
  experiencias: [
    { empresa: "Banco X", cargo: "Product Designer Sênior", area: "Contas digitais", inicio: "2023-01", fim: "2026-01", atividades: ["Design system com tokens e WCAG.", "Testes de usabilidade com Maze."], projetos: ["Onboarding de novos clientes.", "Implementação do Pix e pagamentos."] },
    { empresa: "Saúde Y", cargo: "Product Designer Pleno", area: "Healthtech", inicio: "2022-01", fim: "2023-01", atividades: ["Prototipação de fluxos."], projetos: ["Redesign do app."] },
  ],
  formacao: [{ curso: "Design Gráfico", instituicao: "Faculdade Z", conclusao: "2021" }],
  complementar: ["Curso de UX"],
  idiomas: [{ idioma: "Português", nivel: "Nativo" }, { idioma: "Inglês", nivel: "Avançado (C1)" }],
  competencias: ["Figma", "Design System", "Prototipação", "Testes de usabilidade", "Acessibilidade", "Maze", "Amplitude"],
  mentoria: "",
  dominios: ["Fintech", "Healthtech"],
  nao_confirmado: ["Miro", "Hotjar"],
};

export const CFG = { ...DEFAULT_SEARCH, onsite_enabled: true, onsite_locations: ["Curitiba, Paraná, Brasil"] };
export const W = DEFAULT_WEIGHTS;

export const job = (p: Partial<Job> = {}): Job => ({
  id: "j1", source: "linkedin", external_id: null, url: "", title: "Product Designer Sênior", level: "", company: "Fintech Teste",
  location: "Brasil", work_model: "remote", description: "", salary: "", posted_text: "", applicant_info: "", details_loaded: 1,
  meta: "{}", found_at: "2026-12-15T10:00:00.000Z", last_seen_at: "2026-12-15T10:00:00.000Z", updated_at: "2026-12-15T10:00:00.000Z", ...p,
});
