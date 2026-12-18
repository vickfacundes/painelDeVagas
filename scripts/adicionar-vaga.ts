// Adiciona ao app uma vaga recebida por link (fonte "manual") e a coloca em preparação.
// Uso: npx tsx scripts/adicionar-vaga.ts <arquivo.json>   (campos de NewJob, sem "source")
import { readFileSync } from "node:fs";
import { insertJob, startPreparing } from "../lib/vagas";
const j = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { id, created } = insertJob({ ...j, source: "manual" });
startPreparing(id);
console.log(created ? "adicionada:" : "já existia:", id, "—", j.title, "—", j.company);
