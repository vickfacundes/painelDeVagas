const TZ = "America/Sao_Paulo";
/** AAAA-MM-DD no fuso de Brasília. */
export const dia = (d: Date | string) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(typeof d === "string" ? new Date(d) : d);
export const hoje = () => dia(new Date());
export const fmtData = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "—");
export const fmtDataHora = (iso: string | null | undefined) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—");
/** Dias entre hoje e a data (negativo = passou). */
export const diasAte = (iso: string) => Math.round((Date.parse(`${dia(iso)}T12:00:00Z`) - Date.parse(`${hoje()}T12:00:00Z`)) / 86_400_000);
/** "2026-12-18" (input type=date) → ISO ao meio-dia de Brasília, para não trocar de dia com o fuso. */
export const dateInputToIso = (v: string) => (v ? new Date(`${v}T12:00:00-03:00`).toISOString() : null);
export const isoToDateInput = (iso: string | null | undefined) => (iso ? dia(iso) : "");
