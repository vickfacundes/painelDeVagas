import "server-only";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { explainMcpError } from "./errors";

/**
 * Cliente do servidor MCP eliasbiondo/linkedin-mcp-server.
 *
 * Ferramentas usadas (conferidas no código do servidor, branch main):
 *   search_jobs(keywords, location?, max_pages 1-10, date_posted?, job_type?, experience_level?, work_type?, easy_apply?, sort_by?)
 *     → { url, sections: { page_1: { total_results?, jobs: [{ title, company, location, job_id, job_url, insight, metadata }] } }, job_ids }
 *   get_job_details(job_id)
 *     → { url, sections: { job_posting: { title, company, location, posted_time, applicant_info, work_type[], description, job_id } } }
 *
 * O servidor NÃO oferece ferramenta para se candidatar, enviar mensagem ou convite.
 * Este app só chama as duas ferramentas de leitura acima.
 *
 * Login: feito no próprio servidor (`uv run linkedin-mcp-server --login`, em janela de navegador).
 * O app nunca vê nem guarda senha ou cookie do LinkedIn.
 *
 * Configuração (uma das duas):
 *   LINKEDIN_MCP_URL=http://127.0.0.1:8000/mcp            (servidor rodando com --transport streamable-http)
 *   LINKEDIN_MCP_DIR=/caminho/para/linkedin-mcp-server     (o app inicia o servidor via stdio com `uv --directory DIR run linkedin-mcp-server`)
 */

export type McpConfig = { mode: "http"; url: string } | { mode: "stdio"; command: string; args: string[] } | null;

export function mcpConfig(): McpConfig {
  const url = process.env.LINKEDIN_MCP_URL?.trim();
  if (url) return { mode: "http", url };
  const dir = process.env.LINKEDIN_MCP_DIR?.trim();
  if (dir) return { mode: "stdio", command: process.env.LINKEDIN_MCP_UV?.trim() || "uv", args: ["--directory", dir, "run", "linkedin-mcp-server"] };
  return null;
}

export class McpUnavailableError extends Error {}
export { explainMcpError };

export async function withMcp<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const cfg = mcpConfig();
  if (!cfg) throw new McpUnavailableError("LinkedIn MCP não configurado. Defina LINKEDIN_MCP_URL ou LINKEDIN_MCP_DIR no .env.local.");
  const client = new Client({ name: "busca-de-vagas", version: "1.0.0" });
  const transport = cfg.mode === "http"
    ? new StreamableHTTPClientTransport(new URL(cfg.url))
    // stdio: só repassa PATH/HOME — nenhuma variável do app (chaves de IA etc.) vai para o processo filho
    : new StdioClientTransport({ command: cfg.command, args: cfg.args, env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" }, stderr: "ignore" });
  // erros de fechamento do stream (AbortError ao encerrar) não são falhas da busca
  client.onerror = () => {};
  transport.onerror = () => {};
  try {
    await client.connect(transport);
  } catch (e) {
    throw new McpUnavailableError(explainMcpError((e as Error).message));
  }
  try {
    return await fn(client);
  } finally {
    await client.close().catch(() => {});
  }
}

/** Chama uma ferramenta e devolve o JSON do resultado (structuredContent ou texto JSON). */
export async function callTool<T>(c: Client, name: string, args: Record<string, unknown>, timeoutMs = 180_000): Promise<T> {
  const res = await c.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs });
  const text = Array.isArray(res.content) ? res.content.filter((x) => x.type === "text").map((x) => (x as { text: string }).text).join("\n") : "";
  if (res.isError) throw new Error(explainMcpError(text));
  if (res.structuredContent && typeof res.structuredContent === "object") {
    const sc = res.structuredContent as Record<string, unknown>;
    // FastMCP embrulha retornos não-objeto em { result }
    return (("result" in sc && Object.keys(sc).length === 1 ? sc.result : sc) as T);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Resposta inesperada do LinkedIn MCP (não é JSON).");
  }
}

export type McpStatus =
  | { configured: false }
  | { configured: true; mode: "http" | "stdio"; target: string; ok: true; tools: string[]; hasSearch: boolean; hasDetails: boolean }
  | { configured: true; mode: "http" | "stdio"; target: string; ok: false; error: string };

/** Conecta e lista as ferramentas — não acessa o LinkedIn. */
export async function checkMcp(): Promise<McpStatus> {
  const cfg = mcpConfig();
  if (!cfg) return { configured: false };
  const target = cfg.mode === "http" ? cfg.url : `${cfg.command} ${cfg.args.join(" ")}`;
  try {
    const tools = await withMcp(async (c) => (await c.listTools()).tools.map((t) => t.name));
    return { configured: true, mode: cfg.mode, target, ok: true, tools, hasSearch: tools.includes("search_jobs"), hasDetails: tools.includes("get_job_details") };
  } catch (e) {
    return { configured: true, mode: cfg.mode, target, ok: false, error: (e as Error).message };
  }
}
