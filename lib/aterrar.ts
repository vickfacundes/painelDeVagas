import type { Perfil } from "./perfil";
import { norm } from "./texto";

type Saida = { sugestoes: { tipo: "destacar" | "ordem" | "lacuna" | "termo" | "aviso"; texto: string }[]; resumo: string; competencias: string[]; mensagem: string };

/** Guarda anti-invenção: números que não existem no perfil derrubam o texto gerado. */
export function aterrar<T extends Saida>(s: T, p: Perfil): T {
  const fonte = norm(JSON.stringify(p));
  const numerosOk = (t: string) => (t.match(/\d+(?:[.,]\d+)?%?/g) ?? []).every((n) => fonte.includes(norm(n)));
  const mine = new Set(p.competencias.map(norm));
  return {
    ...s,
    sugestoes: s.sugestoes,
    resumo: numerosOk(s.resumo) ? s.resumo : "",
    competencias: s.competencias.filter((c) => mine.has(norm(c))),
    mensagem: numerosOk(s.mensagem) ? s.mensagem : "",
  };
}
