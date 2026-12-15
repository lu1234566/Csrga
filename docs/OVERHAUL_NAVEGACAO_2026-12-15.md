# Mentoria360 — reformulação da experiência de uso

15/12/2026 · Base de trabalho: main em 7c6cff5 (relatório consolidado anterior).

## Navegação e apresentação

- A abertura normal é a seleção de turma, sem fila nominal ou indicadores de risco expostos automaticamente. Busca por nome, RA ou código de turma com abertura direta da Ficha 360°. A logo institucional existente foi preservada, com navegação azul-marinho e acentos laranja.
- Ao escolher uma turma, a lista de estudantes surge primeiro. Indicadores e filtros avançados são opcionais; Caderno de orientação é uma aba da mesma área.
- A barra de contexto permite mudar de turma ou retornar ao início. Projetos, Radar, Caderno, relatórios, criação rápida e Gestão V2 respeitam o contexto. Não há alteração da base de registros pela filtragem. A governança permanece uma visão geral, não uma visão de turma.
- Radar e Relatórios foram separados. PDF individual exige escolha explícita de estudante, salvo acesso direto a partir da ficha. Lote ZIP possui opção própria, com seleção de turma/estudantes, destino, período e verificação de escopo. Conselho e orientações alimentares mantêm os fluxos existentes. A exportação institucional continua condicionada ao servidor e à permissão do perfil; a filtragem de turma restringe a apresentação.
- O menu oculta áreas indisponíveis ao papel; a troca de perfil em demonstração limpa o contexto e a ficha aberta. Eventos mantém somente a área autorizada. A apresentação guiada continua disponível na URL com `?apresentacao=1`.
- A Ficha 360° conserva os registros e abas, com títulos mais curtos e cabeçalho adaptado a telas estreitas.

## Validação realizada

| Verificação | Resultado |
|---|---|
| bun install --frozen-lockfile | OK (270 dependências, lockfile intacto; Bun 1.4.5) |
| bun run lint | OK (TypeScript, ESLint do app e regras) |
| bun run build | OK (aviso preexistente de tamanho de chunk) |
| bun test | 39 passaram, 0 falharam |
| python -m unittest discover -s scripts -v | 6 passaram, 0 falharam |
| node --test functions/policy.test.cjs | 12 passaram, 0 falharam |
| bun run test:e2e | 20 passaram, 0 falharam, incluindo HTML offline |

A suíte foi executada com Chromium Headless 158 alternativo porque o executável do sistema estava ausente e o CDN Playwright não estava acessível. O artefato offline foi gerado localmente para incluir o teste correspondente. As três verificações novas cobrem navegação pela turma, busca móvel e ZIP com somente a turma selecionada. Os cenários anteriores seguem cobrindo edição, filtros, matrícula duplicada, CSV, frequência sem sessão, decisões de conselho, cofre, PDFs e papéis simulados. Foram inspecionadas capturas da abertura, da lista de turma e da área de relatórios no build local.

## Segurança e limites

Somente dados demonstrativos e sintéticos foram usados. Nenhum JSON privado, planilha, relatório com dados reais, senha, captura pessoal ou artefato de build foi incluído no commit. A seleção de turma é um filtro de navegação, não uma autorização; permanece o controle existente do backend e do cofre. Não se alteraram regras de acesso, configuração Firebase ou políticas de deploy. Não foi feita nova homologação de OAuth, Firestore institucional, permissões de documentos, backup/restauração nem piloto com dados reais. O aviso de tamanho de bundle permanece para uma futura etapa de otimização compatível com o HTML offline.
