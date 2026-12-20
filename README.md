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
- **Demonstração:** as seis telas, filtros, relatórios e simulação de perfis. Os registros detalhados (matrículas, reuniões, apoios, projetos, college) são projetados no Início, na Turma, na ficha e no Conselho sem armazenar uma cópia por tela.
- **Cofre local:** [importação revisada](docs/IMPORTACAO_LOCAL.md) e [salvamento cifrado](docs/COFRE_LOCAL.md) em equipamento/origem autorizados. Sem login ou sincronização. Privacidade do processamento não implica autorização de uso de dados.
- **Institucional (desligado por padrão):** configure um Firebase isolado conforme [segurança](security_spec.md). O servidor decide papel e turmas, registra consultas sensíveis e exportações, e as regras validam registros filhos sem regravar a ficha do estudante. A Gestão V2 institucional e a impressão familiar institucional não estão liberadas. Não há homologação nem implantação automática.

A logo fornecida é usada na navegação e nos relatórios. Não se presume aprovação institucional de um deploy por constar a identidade visual.

## Experiência de uso
O menu tem seis telas: **Início** (o que precisa de atenção hoje), **Turmas** (grade com o último contato de cada estudante), **Estudante** (ficha única), **Conselho**, **Relatórios** e **Administração** (cadastro, cofre e auditoria). Veja [reorganização em seis telas](docs/REORGANIZACAO_TELAS_2026-12-19.md).

Cada pessoa da coordenação escolhe o próprio nome no topo (**Quem está usando?**) e o Início passa a mostrar **Meu trabalho**, com atalhos para as tarefas comuns. A equipe é cadastrada em Administração › Equipe. Cada tela tem **Como usar esta tela**, e o **Guia rápido** fica no menu lateral. Veja [área por pessoa](docs/AREA_POR_PESSOA.md) e o [guia rápido para imprimir](docs/GUIA_RAPIDO_COORDENACAO.md).

Os estudantes ficam em Administração › Estudantes: uma lista com busca e filtros, onde a coordenação cadastra (um por vez ou por planilha) e corrige cadastros. Só nome, turma e ano letivo são obrigatórios; o RA é opcional. Veja [cadastro de estudantes](docs/CADASTRO_ESTUDANTES.md).
