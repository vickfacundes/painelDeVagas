/** Minúsculas, sem acento, espaços simples. */
export function norm(s: string) {
  return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Chave de deduplicação de link: sem protocolo, www, query, hash e barra final. LinkedIn vira /jobs/view/<id>. */
export function urlKey(url: string): string | null {
  const raw = (url || "").trim();
  if (!raw) return null;
  try {
    const u = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    const host = u.hostname.replace(/^www\./, "").replace(/^[a-z]{2}\.linkedin\.com$/, "linkedin.com");
    const li = host === "linkedin.com" ? (u.pathname.match(/\/jobs\/view\/(?:[^/]*?-)?(\d+)/)?.[1] ?? u.searchParams.get("currentJobId")) : null;
    if (li) return `linkedin.com/jobs/view/${li}`;
    return `${host}${u.pathname.replace(/\/+$/, "")}`.toLowerCase();
  } catch {
    return null;
  }
}

export function isHttpUrl(s: string) {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Tira o sufixo de local/formato que algumas empresas repetem por cidade: "Designer (Remote, Fortaleza)" → "Designer". */
export function tituloBase(title: string): string {
  return title.replace(/\s*[([](?=[^)\]]*\b(remote|remoto|hybrid|h[ií]brido|on-?site|presencial)\b)[^)\]]*[)\]]\s*$/i, "").trim();
}
