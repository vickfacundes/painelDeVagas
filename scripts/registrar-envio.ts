// Uso: npx tsx scripts/registrar-envio.ts <linkedin_job_id | id da vaga no app> "<anotação>" [data ISO do envio, se não foi agora]
import { get } from "../lib/db";
import { markSent, startPreparing, updateApplication } from "../lib/vagas";
const [ext, nota, quando] = process.argv.slice(2);
const j = get<{ id: string; title: string; company: string }>("SELECT id, title, company FROM jobs WHERE external_id = ? OR id = ?", ext, ext);
if (!j) throw new Error("vaga não encontrada: " + ext);
startPreparing(j.id);
markSent(j.id, quando ? new Date(quando).toISOString() : new Date().toISOString());
if (nota) updateApplication(j.id, { notes: nota } as never);
console.log("registrada:", j.title, "—", j.company);
