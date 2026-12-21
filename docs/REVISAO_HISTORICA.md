# Revisão histórica e homologação da base compartilhada

## Objetivo

Transformar o histórico das planilhas e dos documentos já importados em registros utilizáveis, preservando a origem. Não é necessário carregar um novo JSON. A implantação do código não escreve, apaga ou reimporta dados por si só.

## Onde trabalhar

- **Administração → Histórico importado**: fila por turma, estudante, categoria de origem e situação. Modelos sem relato, documentos retidos e associações contraditórias não viram registros automaticamente.
- **Ficha do estudante → Revisão histórica**: os mesmos itens limitados àquele cadastro, com acesso ao documento de origem.
- **Turmas → Projetos**: exibe os projetos identificados por colunas explícitas ("Projetos", "Personal Project", "E E"/"Extended Essay") ainda a conferir, além do quadro de projetos cadastrados. Valores explicitamente ausentes ou sem projeto são ignorados.

## Revisar um documento

1. Compare a identidade da pessoa com o documento original. Se a associação depender somente da linha da planilha, faça essa conferência antes de qualquer registro.
2. Leia a transcrição preservada. Textos curtos podem preencher um rascunho; cabeçalhos isolados de modelos são removidos apenas do rascunho. Textos longos não são cortados automaticamente; filtre Documentos longos e use os blocos de leitura para selecionar passagens conferidas no rascunho. Corrija palavras coladas somente comparando com o documento original.
3. Escreva um resumo pedagógico conferido. O histórico gera uma entrada consolidada por documento. Havendo diversos relatos/datas, preserve as datas confirmadas no texto; se não houver uma data de ocorrência inequívoca, marque "Sem data confirmada". Nunca use a data de leitura/migração como data de atendimento. Para atendimentos adicionais, use o formulário normal da linha do tempo.
4. Selecione a visibilidade. PEI, ocorrências, observações e demais fontes de coordenação permanecem restritas. Um resumo geral deve ser adequado à equipe e à família; o relatório familiar ainda exige seleção individual do registro. Não copie diagnóstico, ocorrências ou dados de terceiros para o resumo geral.
5. Acrescente encaminhamento e prazo somente se forem comprovados. O registro sem data não entra no indicador de último atendimento e aparece em relatórios de todo o histórico, não nos filtrados por período.
6. Confirme o vínculo e a revisão. Na base compartilhada, a criação do registro e da auditoria ocorre em uma transação do Firestore. A chave estável por estudante/documento impede que duas pessoas confirmem a mesma origem em paralelo. Em caso de disputa, a primeira confirmação prevalece; as demais devem atualizar a lista.

Para projetos, valide o texto e escolha uma etapa se houver comprovação. "Etapa não informada" não significa atraso, ausência de tema nem conclusão. O campo original preservado não é alterado. A revisão não cria duplicatas quando já existe um projeto do mesmo tipo. Projetos de origem não revisados são distinguidos nos relatórios internos e não entram automaticamente no relatório familiar.

## Relatórios

- **Família**: seleção explícita de registros gerais conferidos; sem transcrição bruta, PEI ou ocorrências.
- **Interno**: projetos de origem identificados e sinalização de histórico ainda não revisado; registra o resumo pedagógico depois da confirmação. Não sugere que "nenhum registro estruturado" significa que nunca houve atendimento.
- **Integral**: mantém os campos e transcrições originais para conferência restrita. Matrícula e mentor não são inferidos se estiverem ausentes.

## Teste de sincronização em produção (sem alterar alunos)

1. Abra o endereço institucional com duas contas Google autorizadas, em dispositivos ou sessões diferentes.
2. Nas duas telas, abra **Administração → Base compartilhada → Teste de sincronização da equipe**.
3. A primeira pessoa clica **Enviar sinal de teste**. A segunda deve ver o e-mail e horário confirmados, sem recarregar.
4. A segunda envia um sinal. A primeira deve receber a atualização igualmente.
5. Anote data, contas testadas e resultado. Se o sinal não aparecer, confira conexão, status ativo na lista `staff` e acesso ao projeto; não crie cadastros fictícios na base de produção.

O botão só grava o último sinal técnico em `meta/sync_check`, atualizado quando alguém envia novo sinal. Não há dados de estudante nele. Essa verificação valida a comunicação e autenticação reais; não substitui o teste automático de todas as operações ou uma homologação com os demais membros da equipe.

## Testes locais

Somente projeto fictício `demo-mentoria360`. Nenhum arquivo privado ou credencial real é necessário.

- `bun run lint`, `bun run build`, `bun test src`: validação de tipos, compilação e testes de lógica.
- `bun run test:rules`: regras Firestore.
- `bun run test:shared`: sessões em navegadores, sincronização, importação, concorrência, persistência e sinal técnico.
- `npx -y firebase-tools@14 emulators:exec --project demo-mentoria360 --only auth,firestore "bun run tests/history.concurrent.emulator.ts"`: dois clientes SDK independentes, confirmação concorrente, auditoria única, sincronização e preservação da origem.

A atualização não substitui backup institucional. Preserve as transcrições e o JSON autorizado em local privado; não inclua dados reais no Git, em testes ou no bundle.
