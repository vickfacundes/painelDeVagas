"""Textos-base do currículo — EXEMPLO FICTÍCIO.

`npm run setup` copia esta pasta para data/curriculos/ (fora do git). Edite a cópia com os seus dados:
só fatos do seu currículo real, nada inventado.
"""

HEAD = {
    "nome": "Ana Exemplo",
    "email": "ana@example.com",
    "linkedin": "linkedin.com/in/ana-exemplo",
    "portfolio": "example.com",
    # Telefone: preencha "telefone" OU aponte "cv_original" para o PDF do seu currículo
    # (o telefone é lido dele na hora de gerar e não fica salvo em lugar nenhum).
    "telefone": "",
    "cv_original": "",
}

LABELS = {
    "en": {"resumo": "Summary", "skills": "Skills", "exp": "Professional Experience", "edu": "Education", "idiomas": "Languages", "portfolio": "Portfolio"},
    "pt": {"resumo": "Resumo", "skills": "Competências", "exp": "Experiência Profissional", "edu": "Formação", "idiomas": "Idiomas", "portfolio": "Portfólio"},
}

EDU = {
    "en": ["Bachelor's Degree in Graphic Design – Universidade Exemplo, Brazil, 2021"],
    "pt": ["Bacharelado em Design Gráfico – Universidade Exemplo, 2021"],
}

LANG = {
    "en": "Portuguese (native), English (advanced, C1)",
    "pt": "Português (nativo), Inglês (avançado, C1)",
}

# Competências: chave -> (nome, descrição). Cada vaga escolhe quais e em que ordem.
SKILLS = {
    "en": {
        "ds": ("Design systems in Figma", "components, tokens, documentation and standardization across teams"),
        "product": ("Product design", "end-to-end for web and mobile, user flows, information architecture, prototyping"),
        "research": ("Research", "user interviews, usability testing (Maze), heuristic evaluation, benchmarking"),
    },
    "pt": {
        "ds": ("Design systems no Figma", "componentes, tokens, documentação e padronização entre times"),
        "product": ("Product design", "ponta a ponta para web e mobile, fluxos, arquitetura de informação, prototipação"),
        "research": ("Pesquisa", "entrevistas, testes de usabilidade (Maze), avaliação heurística, benchmarking"),
    },
}

# Experiências: empresa -> cargo, área, período e bullets (chave -> texto). Cada vaga escolhe os bullets.
EXP = {
    "en": {
        "Empresa Alfa": {
            "cargo": "Senior Product Designer", "area": "Fintech, payments, web", "periodo": "03/2023 – 10/2026",
            "b": {
                "ds": "Maintained the design system's components, tokens and documentation, following WCAG.",
                "research": "Ran interviews and usability tests (Maze) to validate hypotheses with PM and engineering.",
                "pix": "Designed the Pix payment journey inside the platform.",
            },
        },
        "Empresa Beta": {
            "cargo": "Product Designer", "area": "Healthtech, mobile app", "periodo": "06/2021 – 02/2023",
            "b": {
                "redesign": "Redesigned the mobile app used by healthcare professionals in the field.",
                "handoff": "Prototyped high-fidelity flows in Figma and handed them off to developers.",
            },
        },
    },
    "pt": {
        "Empresa Alfa": {
            "cargo": "Product Designer Sênior", "area": "Fintech, pagamentos, web", "periodo": "03/2023 – 10/2026",
            "b": {
                "ds": "Mantive componentes, tokens e documentação do design system, seguindo WCAG.",
                "research": "Conduzi entrevistas e testes de usabilidade (Maze) para validar hipóteses com PM e engenharia.",
                "pix": "Desenhei a jornada de pagamento via Pix dentro da plataforma.",
            },
        },
        "Empresa Beta": {
            "cargo": "Product Designer Pleno", "area": "Healthtech, app mobile", "periodo": "06/2021 – 02/2023",
            "b": {
                "redesign": "Redesenhei o app usado por profissionais de saúde em campo.",
                "handoff": "Prototipei fluxos em alta fidelidade no Figma e fiz o handoff para o desenvolvimento.",
            },
        },
    },
}
