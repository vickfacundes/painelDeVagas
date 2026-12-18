"""Conteúdo por vaga — EXEMPLO FICTÍCIO. Cada item vira um PDF.
Use só fatos de base.py: o resumo pode reordenar e enfatizar, nunca inventar."""


def exp(*specs):
    return [{"empresa": e, "bullets": b} for e, b in specs]


VAGAS = [
    {
        "id": "exemplo-1", "lang": "pt", "local": "Brasil · Remoto",
        "arquivo": "Currículo - Ana Exemplo - Product Designer (Empresa Exemplo)",
        "headline": "Product Designer Sênior | Fintech, Design Systems e Pesquisa",
        "resumo": "Product Designer com 5 anos de experiência em produtos web e mobile. Mantenho design systems documentados e conduzo pesquisa e testes de usabilidade para validar decisões com produto e engenharia.",
        "skills": ["product", "ds", "research"],
        "exp": exp(
            ("Empresa Alfa", ["pix", "ds", "research"]),
            ("Empresa Beta", ["redesign", "handoff"]),
        ),
    },
]
