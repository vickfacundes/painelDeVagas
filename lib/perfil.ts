import fs from "node:fs";
import path from "node:path";

export type Experiencia = { empresa: string; cargo: string; area: string; inicio: string; fim: string; atividades: string[]; projetos: string[] };
export type Perfil = {
  nome: string;
  email: string;
  linkedin: string;
  portfolio: string;
  objetivo: string[];
  resumo: string;
  experiencias: Experiencia[];
  formacao: { curso: string; instituicao: string; conclusao: string }[];
  complementar: string[];
  idiomas: { idioma: string; nivel: string }[];
  competencias: string[];
  mentoria: string;
  dominios: string[];
  nao_confirmado: string[];
  /** Opcional: textos da mensagem para recrutador(a). Sem eles, o app monta uma versão genérica a partir do perfil. */
  mensagem_modelo?: {
    apresentacao_pt?: string; // "Sou Product Designer Sênior com ..." (sem ponto final)
    apresentacao_en?: string; // "I'm a Senior Product Designer with ..." (sem ponto final)
    resultado_pt?: string; // uma frase com um resultado real do seu CV
    resultado_en?: string;
    agradecimento_pt?: string; // ex.: "Obrigada!" ou "Obrigado!"
  };
};

export function perfilPath() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.PERFIL_PATH || "./data/perfil.json");
}

/** Lido a cada chamada (o arquivo é pequeno): editar o JSON reflete na hora. */
export function loadPerfil(): Perfil | null {
  try {
    return JSON.parse(fs.readFileSync(perfilPath(), "utf8")) as Perfil;
  } catch {
    return null;
  }
}

const ym = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return y * 12 + (m - 1);
};

/** Anos como Product Designer (soma dos períodos cujo cargo contém "Product Designer"). */
export function anosEmProduto(p: Perfil): number {
  const meses = p.experiencias.filter((e) => /product designer/i.test(e.cargo)).reduce((a, e) => a + Math.max(0, ym(e.fim) - ym(e.inicio)), 0);
  return Math.round((meses / 12) * 10) / 10;
}

/** Anos em todas as experiências do perfil (qualquer cargo). */
export function anosTotais(p: Perfil): number {
  const meses = p.experiencias.reduce((a, e) => a + Math.max(0, ym(e.fim) - ym(e.inicio)), 0);
  return Math.round((meses / 12) * 10) / 10;
}

export const periodo = (e: Experiencia) => {
  const f = (s: string) => {
    const [y, m] = s.split("-");
    return `${m}/${y}`;
  };
  return `${f(e.inicio)} até ${f(e.fim)}`;
};
