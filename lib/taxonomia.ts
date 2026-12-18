import { norm } from "./texto";

/**
 * Competências que o app reconhece no texto da vaga.
 * `termos` são trechos já normalizados (minúsculas, sem acento) procurados com fronteira de palavra.
 * Se o rótulo estiver em `competencias` do seu perfil, conta como "você tem"; senão, vira lacuna.
 * `temSe`: você tem esta competência se tiver qualquer uma destas (ex.: analytics ← Amplitude/PostHog).
 */
export type Skill = { label: string; termos: string[]; temSe?: string[] };

export const SKILLS: Skill[] = [
  { label: "Figma", termos: ["figma"] },
  { label: "Design System", termos: ["design system", "design systems", "sistema de design", "design tokens", "tokens de design", "biblioteca de componentes", "component library"] },
  { label: "Prototipação", termos: ["prototipo", "prototipos", "prototipacao", "prototipar", "prototype", "prototypes", "prototyping"] },
  { label: "UI Design", termos: ["ui design", "interface design", "design de interface", "design de interfaces", "visual design", "ui designer"] },
  { label: "Design de interação", termos: ["interaction design", "design de interacao", "microinteracoes", "microinteractions"] },
  { label: "Pesquisa com usuários", termos: ["user research", "pesquisa com usuario", "pesquisa com usuarios", "pesquisas com usuarios", "ux research", "user interviews", "entrevistas com usuarios", "discovery", "descoberta de produto", "pesquisa qualitativa", "qualitative research", "pesquisa e descoberta", "pesquisas e entrevistas", "entrevistas com clientes"] },
  { label: "Testes de usabilidade", termos: ["usability test", "usability tests", "usability testing", "teste de usabilidade", "testes de usabilidade"] },
  { label: "Acessibilidade", termos: ["acessibilidade", "accessibility", "wcag", "a11y"] },
  { label: "Arquitetura da informação", termos: ["arquitetura da informacao", "arquitetura de informacao", "information architecture"] },
  { label: "Jornada do usuário", termos: ["jornada do usuario", "jornadas", "user journey", "user journeys", "journey map", "journey mapping", "customer journey", "user flow", "user flows", "fluxos de usuario"] },
  { label: "Benchmarking", termos: ["benchmark", "benchmarking", "benchmarks", "analise competitiva", "competitive analysis"] },
  { label: "Card sorting", termos: ["card sorting"] },
  { label: "Testes A/B", termos: ["a/b test", "a/b tests", "a/b testing", "teste a/b", "testes a/b", "ab testing"] },
  { label: "Heatmaps", termos: ["heatmap", "heatmaps", "mapa de calor", "mapas de calor"] },
  { label: "Avaliação heurística", termos: ["heuristica", "heuristicas", "heuristic", "heuristics"] },
  { label: "Métricas de experiência", termos: ["nps", "umux", "csat", "ux metrics", "metricas de ux", "metricas de experiencia"] },
  { label: "Analytics de produto", termos: ["product analytics", "data-driven", "data driven", "orientado a dados", "orientada a dados", "metricas de produto", "product metrics", "analise de dados", "kpis"], temSe: ["Amplitude", "Metabase", "PostHog"] },
  { label: "Design Thinking", termos: ["design thinking"] },
  { label: "Workshops e facilitação", termos: ["workshop", "workshops", "facilitacao", "facilitation", "facilitar"] },
  { label: "Metodologias ágeis", termos: ["agil", "ageis", "agile", "squad", "squads"] },
  { label: "Scrum", termos: ["scrum"] },
  { label: "Handoff e documentação", termos: ["handoff", "hand-off", "documentacao", "documentation", "especificacoes", "specs"] },
  { label: "Colaboração com PM e engenharia", termos: ["stakeholders", "stakeholder", "cross-functional", "multidisciplinar", "multidisciplinares", "product managers", "product manager", "engenharia", "engineers", "desenvolvedores"] },
  { label: "Mobile / app", termos: ["mobile", "ios", "android", "aplicativo", "aplicativos", "apps"] },
  { label: "Design responsivo", termos: ["responsivo", "responsiva", "responsive"] },
  { label: "IA no processo de design", termos: ["inteligencia artificial", "ia generativa", "generative ai", "genai", "ai tools", "ferramentas de ia", "ai-first", "ai first", "ai-powered", "llm", "llms", "ai-driven"] },
  { label: "Desenvolvimento com IA", termos: ["vibe coding", "claude code", "ai coding", "prototipos em codigo", "code prototypes", "prototipar em codigo"] },
  { label: "MVP / produto do zero", termos: ["mvp", "0 a 1", "0 to 1", "zero to one", "do zero", "from scratch"] },
  { label: "Mentoria", termos: ["mentoria", "mentorar", "mentoring", "mentor"] },
  { label: "Gestão de pessoas", termos: ["gestao de pessoas", "people management", "gestao de time", "gerir time", "liderar time", "lead a team", "manage a team", "managing designers", "direct reports"] },
  { label: "HTML e CSS", termos: ["html", "css"] },
  { label: "JavaScript / TypeScript", termos: ["javascript", "typescript"] },
  { label: "React", termos: ["react", "react native", "next.js", "nextjs"] },
  { label: "UX Writing", termos: ["ux writing", "microcopy", "ux writer"] },
  { label: "Service Design", termos: ["service design", "design de servico", "design de servicos", "service blueprint", "blueprint de servico"] },
  { label: "Motion design", termos: ["motion design", "motion", "animacoes", "animations"] },
  { label: "Double Diamond", termos: ["double diamond", "duplo diamante"] },
  { label: "JTBD", termos: ["jtbd", "jobs to be done", "jobs-to-be-done"] },
  { label: "Design Sprint", termos: ["design sprint", "design sprints"] },
  { label: "Atomic Design", termos: ["atomic design"] },
  { label: "Lean UX", termos: ["lean ux"] },
  { label: "OKRs", termos: ["okr", "okrs"] },
  { label: "Maze", termos: ["maze"] },
  { label: "Useberry", termos: ["useberry"] },
  { label: "Jira", termos: ["jira"] },
  { label: "Confluence", termos: ["confluence"] },
  { label: "Amplitude", termos: ["amplitude"] },
  { label: "Metabase", termos: ["metabase"] },
  { label: "PostHog", termos: ["posthog"] },
  { label: "Cursor", termos: ["cursor"] },
  { label: "Lovable", termos: ["lovable"] },
  { label: "Miro", termos: ["miro"] },
  { label: "Mural", termos: ["mural"] },
  { label: "Sketch", termos: ["sketch"] },
  { label: "Adobe XD", termos: ["adobe xd"] },
  { label: "Framer", termos: ["framer"] },
  { label: "ProtoPie", termos: ["protopie"] },
  { label: "Hotjar", termos: ["hotjar"] },
  { label: "Google Analytics", termos: ["google analytics"] },
  { label: "Mixpanel", termos: ["mixpanel"] },
];

export const DOMINIOS: { label: string; termos: string[] }[] = [
  { label: "Fintech", termos: ["fintech", "fintechs", "banco", "bancos", "banking", "bank", "pagamento", "pagamentos", "payment", "payments", "cartao", "cartoes", "credit card", "credito", "pix", "conciliacao", "servicos financeiros", "financial services", "investimentos", "meios de pagamento", "open finance", "crypto", "cripto"] },
  { label: "Healthtech", termos: ["healthtech", "saude", "healthcare", "health", "clinica", "clinicas", "hospital", "hospitais", "medico", "medicos", "pacientes"] },
  { label: "SaaS B2B", termos: ["saas", "b2b"] },
  { label: "E-commerce / varejo", termos: ["e-commerce", "ecommerce", "varejo", "retail", "marketplace"] },
  { label: "Educação", termos: ["edtech", "educacao", "education", "ensino", "alunos"] },
  { label: "Seguros", termos: ["insurtech", "seguros", "seguradora", "insurance"] },
  { label: "Logística / mobilidade", termos: ["logistica", "logistics", "mobilidade", "mobility", "entregas", "delivery"] },
  { label: "Jurídico", termos: ["legaltech", "juridico", "advocacia", "law firm"] },
  { label: "RH", termos: ["hrtech", "recursos humanos", "beneficios corporativos"] },
  { label: "Agro", termos: ["agro", "agronegocio", "agtech"] },
];

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const cache = new Map<string, RegExp>();
function re(termos: string[]) {
  const k = termos.join("|");
  let r = cache.get(k);
  if (!r) {
    r = new RegExp(`(^|[^a-z0-9])(${termos.map(esc).join("|")})(?=$|[^a-z0-9])`);
    cache.set(k, r);
  }
  return r;
}

/** Procura termos num texto JÁ normalizado. */
export const has = (textoNorm: string, termos: string[]) => re(termos).test(textoNorm);

export function skillsIn(textoNorm: string): Skill[] {
  return SKILLS.filter((s) => has(textoNorm, s.termos));
}

export function dominiosIn(textoNorm: string): string[] {
  return DOMINIOS.filter((d) => has(textoNorm, d.termos)).map((d) => d.label);
}

export function temSkill(s: Skill, competencias: string[]): boolean {
  const mine = new Set(competencias.map(norm));
  return mine.has(norm(s.label)) || (s.temSe ?? []).some((x) => mine.has(norm(x)));
}
