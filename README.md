# Mentoria360

Protótipo de acompanhamento pedagógico. A compilação padrão abre uma demonstração com dados fictícios. Não use dados de estudantes em deploy público, no AI Studio, no Git ou em ambientes de teste.

## Rodar e validar
```sh
bun install --frozen-lockfile
bun run lint
bun run build
bun test
python -m unittest discover -s scripts -v
node --test functions/policy.test.cjs
bunx playwright install chromium --only-shell
bun run test:e2e
bun run dev
```

O Playwright roda contra o build de demonstração em loopback. Os perfis de mentoria, professor, coordenação e eventos nessa suíte são simulações, não credenciais reais. A suíte de regras do Firestore usa apenas um projeto demo no emulador; ver [especificação de segurança](security_spec.md). Para ajustar o navegador da suíte, use `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Modos
- **Demonstração:** navegação, fichas, Gestão V2, filtros, relatórios e simulação de perfis. Registros da Gestão V2 são projetados no painel, na Ficha 360°, no Kanban e no Radar sem armazenar uma cópia por tela.
- **Cofre local:** [importação revisada](docs/IMPORTACAO_LOCAL.md) e [salvamento cifrado](docs/COFRE_LOCAL.md) em equipamento/origem autorizados. Sem login ou sincronização. Privacidade do processamento não implica autorização de uso de dados.
- **Institucional (desligado por padrão):** configure um Firebase isolado conforme [segurança](security_spec.md). O servidor decide papel e turmas, registra consultas sensíveis e exportações, e as regras validam registros filhos sem regravar a ficha do estudante. A Gestão V2 institucional e a impressão familiar institucional não estão liberadas. Não há homologação nem implantação automática.

A logo fornecida é usada na navegação e nos relatórios. Não se presume aprovação institucional de um deploy por constar a identidade visual.

## Experiência de uso
A abertura normal começa pela escolha de turma ou busca de estudante. A barra de contexto mantém a turma selecionada, e os relatórios têm área própria. Veja [reformulação da navegação e resultados dos testes](docs/OVERHAUL_NAVEGACAO_2026-12-15.md).
