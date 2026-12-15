# Relatórios institucionais e experiência móvel — 15/12/2026

## Alterações
- PDF individual A4: logo institucional incorporada, cabeçalho em todas as páginas, hierarquia tipográfica, margens e espaçamento, numeração de páginas, datas de relatos e prazos separados, linhas de anotações, data da reunião e duas assinaturas. Prévia acompanha os mesmos campos.
- Referências documentais no relatório interno são identificadas como não verificadas; anexo integral continua restrito à coordenação no cofre localhost. Relatos protegidos continuam fora da pauta familiar.
- Favicon e ícone de atalho usam a marca institucional; favicon também incorporado à demonstração offline.
- Em tela estreita: cartões por padrão na lista, controles de toque, campos de data sem estouro, filtros e relatórios dimensionados ao espaço disponível; ZIP usa compressão leve.
- Conversor local mapeia interesses, clubes e olimpíadas explicitamente informados em campos sem vínculo. Não interpreta texto livre como diagnóstico, situação de projeto, sessão ou relato datado.

## Conferência privada (totais)
Três planilhas: 93 cadastros, 92 e-mails localizados, 426 links originais, 419 referências associadas, 21 pendências. Turmas: 26/23/19/23 e 2 sem turma. A base nova foi gravada fora do checkout e aceita pelo importador. Nenhum JSON privado, documento, identificador ou anexo pessoal foi incluído no Git.
Uma amostra de um Google Doc por planilha retornou 403; os documentos não foram importados. Os totais não comprovam autorização nem conteúdo. Datas ausentes não foram inferidas; a revisão de pendências continua necessária.

## Resultados executados
- bun install --frozen-lockfile: OK.
- bun run lint: OK (TypeScript, aplicação, regras).
- bun run build: OK, aviso de bundle acima de 500 kB (JS ~489 kB gzip).
- bun test: 39 aprovados, 0 falhas.
- python -m unittest discover -s scripts -p 'test_*.py': 6 aprovados.
- Playwright Chromium: 21 aprovados, incluindo PDF em viewport de 360 px, relatório em lote, quatro papéis simulados, edição, filtros, frequência sem sessões, CSV, matrícula duplicada, cofre e demonstração offline em 390 px.
- PDF fictício renderizado e inspecionado em duas páginas.

Não foi medido desempenho em celular físico, nem homologada segurança institucional ou acesso aos Docs. A publicação prioriza o modo demonstrativo; a base privada não é publicada. Não substituir um cofre existente sem backup.
