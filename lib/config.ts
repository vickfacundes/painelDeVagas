import { get, json, run } from "./db";

/** Configuração da busca no LinkedIn MCP. Editável em Preferências. */
export type SearchConfig = {
  titles: string[];
  experience_levels: string[]; // valores do search_jobs: internship|entry|associate|mid_senior|director|executive
  remote_enabled: boolean;
  remote_locations: string[];
  onsite_enabled: boolean;
  onsite_locations: string[];
  date_posted: "past_24_hours" | "past_week" | "past_month";
  max_pages: number;
  max_details: number;
  exclude_title_terms: string[];
  gupy_enabled: boolean; // busca também no portal público da Gupy (sem login)
  gupy_max_age_days: number; // vagas da Gupy publicadas há mais de N dias ficam de fora
  inhire_enabled: boolean; // busca também nas páginas públicas de carreira da InHire (sem login)
  inhire_tenants: string[]; // empresas na InHire (o "x" de x.inhire.app): a InHire não tem busca central
  inhire_max_age_days: number; // vagas publicadas (ou republicadas) há mais de N dias ficam de fora
};

export const DEFAULT_SEARCH: SearchConfig = {
  titles: ["Product Designer", "UX Designer", "UX/UI Designer", "Product Engineer"],
  experience_levels: ["associate", "mid_senior"],
  remote_enabled: true,
  remote_locations: ["Worldwide", "Brasil"],
  onsite_enabled: false,
  onsite_locations: [],
  date_posted: "past_week",
  max_pages: 1,
  max_details: 25,
  exclude_title_terms: ["Júnior", "Junior", "Jr", "Estágio", "Estagiário", "Intern", "Internship", "Trainee"],
  gupy_enabled: true,
  gupy_max_age_days: 45,
  inhire_enabled: true,
  inhire_tenants: ["sympla", "alun", "brq", "talentx", "zappts", "lastlink", "benup", "jeitto", "alice", "cora", "olist", "contabilizei", "warren", "creditas", "stone", "lwsa", "unitech", "intera", "v360", "elements", "finallevel"],
  inhire_max_age_days: 90,
};

/** Pesos dos critérios do score (somam 100 por padrão; você pode mudar). */
export type Weights = { cargo: number; nivel: number; formato: number; competencias: number; dominio: number; idioma: number };
export const DEFAULT_WEIGHTS: Weights = { cargo: 20, nivel: 15, formato: 15, competencias: 30, dominio: 10, idioma: 10 };

function read<T>(key: string, fallback: T): T {
  const r = get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key);
  return r ? { ...fallback, ...json<Partial<T>>(r.value, {}) } : fallback;
}
function write(key: string, value: unknown) {
  run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, JSON.stringify(value));
}

export const getSearchConfig = () => read("search", DEFAULT_SEARCH);
export const saveSearchConfig = (c: SearchConfig) => write("search", c);
export const getWeights = () => read("weights", DEFAULT_WEIGHTS);
export const saveWeights = (w: Weights) => write("weights", w);
export const resetSetting = (key: "search" | "weights") => run("DELETE FROM settings WHERE key = ?", key);
