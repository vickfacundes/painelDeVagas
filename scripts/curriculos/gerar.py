"""Gera currículos ATS (HTML -> PDF) por vaga, só com fatos do seu perfil.

Uso: uv run --with pypdf --with patchright python -I gerar.py <saida_dir> [--id ID ...]
   --id  gera só as vagas com esse id (ou cujo nome de arquivo contém o texto); pode repetir.

Seus dados ficam fora do git, em data/curriculos/ (ou na pasta de CURRICULOS_DIR):
  base.py   textos-base do currículo (cabeçalho, experiências, competências, formação, idiomas)
  vagas.py  conteúdo por vaga (título, resumo, ordem de competências e experiências)
Sem essa pasta, usa o exemplo fictício de scripts/curriculos/exemplo/.
"""

import html
import os
import re
import sys
import asyncio

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(AQUI))
DADOS = os.path.expanduser(os.environ.get("CURRICULOS_DIR") or os.path.join(RAIZ, "data", "curriculos"))
if not os.path.exists(os.path.join(DADOS, "base.py")):
    print(f"Aviso: {DADOS}/base.py não existe; usando o exemplo fictício (rode `npm run setup`).", file=sys.stderr)
    DADOS = os.path.join(AQUI, "exemplo")
sys.path.insert(0, DADOS)
from base import EXP, SKILLS, EDU, LANG, HEAD, LABELS  # noqa: E402
from vagas import VAGAS  # noqa: E402


def telefone() -> str:
    """Telefone: HEAD["telefone"], ou lido do PDF em HEAD["cv_original"] (assim não fica salvo em lugar nenhum)."""
    if HEAD.get("telefone"):
        return HEAD["telefone"]
    cv = HEAD.get("cv_original")
    if not cv:
        return ""
    try:
        from pypdf import PdfReader

        txt = "\n".join(p.extract_text() or "" for p in PdfReader(os.path.expanduser(cv)).pages)
        m = re.search(r"(\+?55\s*)?\(?\d{2}\)?\s*9?\s?\d{4}[-\s]?\d{4}", txt)
        if m:
            digits = re.sub(r"\D", "", m.group(0))
            if digits.startswith("55"):
                digits = digits[2:]
            return f"+55 {digits[:2]} {digits[2:-4]}-{digits[-4:]}"
    except Exception:
        pass
    return ""


def e(s: str) -> str:
    return html.escape(s, quote=False)


def render(v: dict, tel: str) -> str:
    lang = v["lang"]
    L = LABELS[lang]
    contato = [x for x in [tel, HEAD["email"], HEAD["linkedin"], f'{L["portfolio"]}: {HEAD["portfolio"]}' if HEAD.get("portfolio") else ""] if x]
    if v.get("local"):
        contato.append(v["local"])
    out = [
        "<!DOCTYPE html><html><head><meta charset='utf-8'><title>CV</title><style>",
        "@page{size:A4;margin:16mm 16mm 14mm}",
        "body{font-family:Arial,Helvetica,sans-serif;font-size:10pt;line-height:1.38;color:#111;margin:0}",
        "h1{font-size:18pt;margin:0 0 2pt;letter-spacing:.5pt}",
        ".headline{font-size:11pt;font-weight:bold;margin:0 0 3pt}",
        ".contato{font-size:9.5pt;margin:0 0 8pt}",
        "h2{font-size:10.5pt;text-transform:uppercase;letter-spacing:.6pt;border-bottom:1px solid #444;margin:11pt 0 5pt;padding-bottom:1pt}",
        "h3{font-size:10pt;margin:8pt 0 0}",
        ".periodo{font-size:9.5pt;color:#333;margin:0 0 2pt}",
        "ul{margin:2pt 0 0 14pt;padding:0}li{margin:0 0 2pt}",
        "p{margin:0 0 4pt}",
        "</style></head><body>",
        f"<h1>{e(HEAD['nome'].upper())}</h1>",
        f"<p class='headline'>{e(v['headline'])}</p>",
        f"<p class='contato'>{' | '.join(e(x) for x in contato)}</p>",
        f"<h2>{L['resumo']}</h2><p>{e(v['resumo'])}</p>",
        f"<h2>{L['skills']}</h2>",
    ]
    for k in v["skills"]:
        nome, desc = SKILLS[lang][k]
        out.append(f"<p><b>{e(nome)}:</b> {e(desc)}</p>")
    out.append(f"<h2>{L['exp']}</h2>")
    for emp in v["exp"]:
        empresa = emp["empresa"]
        x = EXP[lang][empresa]
        out.append(f"<h3>{e(x['cargo'])} | {e(empresa)} ({e(x['area'])})</h3>")
        out.append(f"<p class='periodo'>{e(x['periodo'])}</p><ul>")
        for b in emp["bullets"]:
            out.append(f"<li>{e(x['b'][b])}</li>")
        out.append("</ul>")
    out.append(f"<h2>{L['edu']}</h2>")
    for line in EDU[lang]:
        out.append(f"<p>{e(line)}</p>")
    out.append(f"<p><b>{L['idiomas']}:</b> {e(LANG[lang])}</p>")
    out.append("</body></html>")
    return "\n".join(out)


async def pdfs(itens: list[tuple[str, str]]):
    from patchright.async_api import async_playwright

    async with async_playwright() as p:
        b = await p.chromium.launch(headless=True)  # navegador limpo, sem a conta do LinkedIn
        page = await b.new_page()
        for html_path, pdf_path in itens:
            await page.goto("file://" + html_path)
            await page.pdf(path=pdf_path, format="A4", print_background=True, prefer_css_page_size=True)
        await b.close()


def main():
    args = sys.argv[1:]
    ids = [args[i + 1] for i, a in enumerate(args) if a == "--id" and i + 1 < len(args)]
    resto = [a for i, a in enumerate(args) if a != "--id" and (i == 0 or args[i - 1] != "--id")]
    if not resto:
        sys.exit("Uso: gerar.py <saida_dir> [--id ID ...]")
    saida = resto[0]
    vagas = [v for v in VAGAS if not ids or any(i == v["id"] or i.lower() in v["arquivo"].lower() for i in ids)]
    if not vagas:
        sys.exit(f"Nenhuma vaga com id {ids} em vagas.py")
    os.makedirs(saida, exist_ok=True)
    tel = telefone()
    itens = []
    for v in vagas:
        h = os.path.join(saida, v["arquivo"] + ".html")
        with open(h, "w") as f:
            f.write(render(v, tel))
        itens.append((h, os.path.join(saida, v["arquivo"] + ".pdf")))
    asyncio.run(pdfs(itens))
    print(f"{len(itens)} currículos gerados em {saida} (telefone {'incluído' if tel else 'NÃO encontrado'})")


if __name__ == "__main__":
    main()
