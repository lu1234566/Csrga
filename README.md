# Mentoria360

Mentoria360 · candidato à versão 1.0.0. Sistema de acompanhamento pedagógico. A compilação padrão abre uma demonstração com dados fictícios. Não use dados de estudantes em deploy público, no AI Studio, no Git ou em ambientes de teste.

## Rodar e validar
```sh
bun install --frozen-lockfile
bun run lint
bun run build
bun test
python -m unittest discover -s scripts -v
bunx playwright install chromium --only-shell
bun run test:e2e
bun run test:rules
bun run test:shared
bun run dev
```

O Playwright roda contra o build de demonstração em loopback. Os perfis de mentoria, professor, coordenação e eventos nessa suíte são simulações, não credenciais reais. As suítes `test:rules` e `test:shared` usam apenas os emuladores do Firebase, com o projeto fictício `demo-mentoria360` e contas fictícias (exigem Java); ver [base compartilhada](docs/BASE_COMPARTILHADA.md). Para ajustar o navegador da suíte, use `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Modos
- **Demonstração:** as seis telas, filtros, relatórios e simulação de perfis. Os registros detalhados (matrículas, reuniões, apoios, projetos, college) são projetados no Início, na Turma, na ficha e no Conselho sem armazenar uma cópia por tela.
- **Cofre local:** [importação revisada](docs/IMPORTACAO_LOCAL.md) e [salvamento cifrado](docs/COFRE_LOCAL.md) em equipamento/origem autorizados. Sem login ou sincronização. Privacidade do processamento não implica autorização de uso de dados.
- **Base compartilhada (desligada por padrão):** cada pessoa da coordenação entra com a conta Google da escola e as alterações vão para o Firestore da escola, com salvamento automático e atualização em tempo real para todos. Acesso só para os e-mails liberados na Equipe, do mesmo domínio. Configuração, limites e testes em [base compartilhada](docs/BASE_COMPARTILHADA.md); regras e riscos em [segurança](security_spec.md). Veja a [homologação](docs/HOMOLOGACAO_1_0.md) e o [backup e recuperação](docs/BACKUP_E_RECUPERACAO.md). A aprovação institucional permanece necessária.

A logo fornecida é usada na navegação e nos relatórios. Não se presume aprovação institucional de um deploy por constar a identidade visual.

## Experiência de uso
O menu tem seis telas: **Início** (o que precisa de atenção hoje), **Turmas** (grade com o último contato de cada estudante), **Estudante** (ficha única), **Conselho**, **Relatórios** e **Administração** (cadastro, cofre e auditoria). Veja [reorganização em seis telas](docs/REORGANIZACAO_TELAS_2026-12-19.md).

Cada pessoa da coordenação escolhe o próprio nome no topo (**Quem está usando?**) e o Início passa a mostrar **Meu trabalho**, com atalhos para as tarefas comuns. A equipe é cadastrada em Administração › Equipe. Cada tela tem **Como usar esta tela**, e o **Guia rápido** fica no menu lateral. Veja [área por pessoa](docs/AREA_POR_PESSOA.md) e o [guia rápido para imprimir](docs/GUIA_RAPIDO_COORDENACAO.md).

Os estudantes ficam em Administração › Estudantes: uma lista com busca e filtros, onde a coordenação cadastra (um por vez ou por planilha) e corrige cadastros. Só nome, turma e ano letivo são obrigatórios; o RA é opcional. Veja [cadastro de estudantes](docs/CADASTRO_ESTUDANTES.md).
