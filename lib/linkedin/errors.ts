/** Traduz os erros documentados do servidor para mensagens acionáveis em português. */
export function explainMcpError(raw: string): string {
  const m = raw || "";
  if (/Authentication required|not authenticated/i.test(m)) return "O servidor do LinkedIn MCP não está logado. Rode `uv run linkedin-mcp-server --login` na pasta do servidor e faça login na janela que abrir.";
  if (/session expired/i.test(m)) return "A sessão do LinkedIn expirou. Rode `uv run linkedin-mcp-server --login` de novo.";
  if (/rate limit/i.test(m)) return "O LinkedIn sinalizou excesso de acessos. Espere uns 5 minutos antes de buscar de novo (e considere reduzir páginas/detalhes por busca).";
  if (/Network error/i.test(m)) return "Erro de rede no servidor do LinkedIn MCP. Confira a conexão e tente de novo.";
  if (/Failed to extract data/i.test(m)) return "O servidor não conseguiu ler a página do LinkedIn (o layout pode ter mudado). Atualize o linkedin-mcp-server.";
  if (/ECONNREFUSED|fetch failed|ENOTFOUND/i.test(m)) return "Não consegui conectar no servidor do LinkedIn MCP. Ele está rodando no endereço configurado em LINKEDIN_MCP_URL?";
  if (/ENOENT|spawn/i.test(m)) return "Não consegui iniciar o servidor do LinkedIn MCP. Confira se o `uv` está instalado e se LINKEDIN_MCP_DIR aponta para a pasta clonada.";
  return m.replace(/^\[[\w_]+\]\s*/, "") || "Erro desconhecido no LinkedIn MCP.";
}

