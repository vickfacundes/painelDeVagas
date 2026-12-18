import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Analise } from "./analise";
import type { Perfil } from "./perfil";
import { emIngles } from "./preparo";
import { aterrar } from "./aterrar";
import type { Job } from "./tipos";

/**
 * Opcional: usa o Claude para escrever sugestões, resumo ajustado e mensagem.
 * Credencial: ANTHROPIC_API_KEY no .env.local, ou login com `ant auth login` (o SDK lê sozinho).
 * Sem credencial, o app usa o modelo local (lib/preparo.ts) e avisa na tela.
 * O que vai para a API: seu perfil (sem telefone) e o texto da vaga. Nada é salvo do lado de lá pelo app.
 */

export const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export function claudeDisponivel() {
  if (process.env.CLAUDE_DESLIGADO === "1") return false;
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return true;
  return fs.existsSync(path.join(os.homedir(), ".config", "anthropic"));
}

export const Saida = z.object({
  sugestoes: z.array(z.object({ tipo: z.enum(["destacar", "ordem", "lacuna", "termo", "aviso"]), texto: z.string() })),
  resumo: z.string().describe("Resumo do currículo reescrito para a vaga, só com fatos do perfil."),
  competencias: z.array(z.string()).describe("Competências do perfil, na ordem mais relevante para a vaga. Só itens da lista do perfil."),
  mensagem: z.string().describe("Mensagem curta para recrutador(a) ou time."),
});
export type SaidaClaude = z.infer<typeof Saida>;

const SYSTEM = `Você ajuda uma pessoa que busca vagas de produto (design, UX ou engenharia de produto) a preparar candidaturas. Regras inegociáveis:
- Use SOMENTE fatos do PERFIL. Não invente experiência, ferramenta, métrica, número, empresa, curso ou resultado.
- Itens em "nao_confirmado" não podem aparecer como competência da pessoa.
- Se a vaga pede algo que não está no perfil, isso é uma "lacuna": diga honestamente, sem sugerir que a pessoa finja ter.
- Sugestões são concretas: qual trecho do currículo destacar, qual termo da vaga usar no lugar de um sinônimo que a pessoa já usa, o que reordenar.
- Resumo: no máximo 5 frases, primeira pessoa implícita, sem adjetivos vazios.
- Mensagem: até 120 palavras, cordial e direta, sem nome de recrutador (não sabemos), assinada só com o primeiro nome. Não diga que a pessoa já se candidatou.
- Escreva no idioma indicado em IDIOMA.`;

export async function gerarComClaude(p: Perfil, job: Job, a: Analise | null): Promise<SaidaClaude> {
  const client = new Anthropic();
  const idioma = emIngles(job) ? "inglês" : "português do Brasil";
  const prompt = [
    `IDIOMA: ${idioma}`,
    "",
    "PERFIL (JSON):",
    JSON.stringify(p),
    "",
    "VAGA:",
    `Título: ${job.title}`,
    `Empresa: ${job.company || "não informado"}`,
    `Local: ${job.location || "não informado"}`,
    `Descrição:\n${job.description || "não informado"}`,
    "",
    a ? `ANÁLISE DO APP: atende = ${a.atende.map((x) => x.item).join("; ")} | lacunas = ${a.lacunas.join("; ") || "nenhuma"}` : "",
  ].join("\n");

  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    messages: [{ role: "user", content: prompt }],
    output_config: { effort: "medium", format: betaZodOutputFormat(Saida) },
    // se a política de segurança recusar, a própria API tenta o modelo de reserva
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (res.stop_reason === "refusal") throw new Error("O Claude recusou o pedido.");
  if (res.stop_reason === "max_tokens") throw new Error("A resposta do Claude veio cortada.");
  const ok = Saida.safeParse(res.parsed_output);
  if (!ok.success) throw new Error("A resposta do Claude veio fora do formato esperado.");
  return aterrar(ok.data, p);
}

