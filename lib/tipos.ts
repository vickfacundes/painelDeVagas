export type JobSource = "linkedin" | "gupy" | "inhire" | "manual";
export const SOURCE_LABEL: Record<JobSource, string> = { linkedin: "LinkedIn (via MCP)", gupy: "Gupy (portal público)", inhire: "InHire (páginas de carreira)", manual: "Adicionada por você" };

export type WorkModel = "" | "remote" | "hybrid" | "onsite";
export const WORK_MODEL_LABEL: Record<WorkModel, string> = { "": "Não informado", remote: "Remoto", hybrid: "Híbrido", onsite: "Presencial" };

export type Job = {
  id: string;
  source: JobSource;
  external_id: string | null;
  url: string;
  title: string;
  level: string;
  company: string;
  location: string;
  work_model: WorkModel;
  description: string;
  salary: string;
  posted_text: string;
  applicant_info: string;
  details_loaded: number;
  meta: string;
  found_at: string;
  last_seen_at: string;
  updated_at: string;
};

export type Verdict = "relevante" | "irrelevante" | "descartada";
export const VERDICT_LABEL: Record<Verdict, string> = { relevante: "Relevante", irrelevante: "Irrelevante", descartada: "Descartada" };

/** "preparando" fica fora do kanban: é material pronto, ainda não enviado. */
export type Stage = "preparando" | "enviada" | "primeiro_contato" | "entrevista" | "encerrada" | "proposta";
export const KANBAN: { id: Exclude<Stage, "preparando">; label: string }[] = [
  { id: "enviada", label: "Candidatura enviada" },
  { id: "primeiro_contato", label: "Primeiro contato" },
  { id: "entrevista", label: "Entrevista agendada" },
  { id: "encerrada", label: "Vaga cancelada / encerrada" },
  { id: "proposta", label: "Proposta feita" },
];
export const STAGE_LABEL: Record<Stage, string> = { preparando: "Em preparação", ...Object.fromEntries(KANBAN.map((k) => [k.id, k.label])) } as Record<Stage, string>;

export type Priority = "alta" | "media" | "baixa";
export const PRIORITY_LABEL: Record<Priority, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

export type Application = {
  job_id: string;
  stage: Stage;
  priority: Priority;
  applied_at: string | null;
  registered_manually: number;
  next_action: string;
  next_action_at: string | null;
  deadline_at: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
};

export const NAO_INFORMADO = "não informado";

export type Veredito = "atencao" | "olhar" | "baixa";
export const VEREDITO_LABEL: Record<Veredito, string> = { atencao: "Merece atenção", olhar: "Vale olhar", baixa: "Pouca aderência" };
