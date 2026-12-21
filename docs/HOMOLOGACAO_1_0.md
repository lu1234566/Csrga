# Checklist de homologação · Mentoria360 1.0

Status: candidato à versão estável. A homologação técnica não equivale à aprovação pedagógica ou institucional.

## Plano de trabalho da equipe

1. **Dados:** Administração → Conferência das planilhas → Controle de qualidade da base. Verificar as inconsistências estruturais e as lacunas de cadastro. Confrontar matrículas, e-mail e turmas com os registros oficiais. Não inferir os valores ausentes.
2. **Histórico:** Administração → Histórico importado. Filtrar por turma e dividir o trabalho entre responsáveis. Os textos curtos têm rascunhos; os longos têm blocos de leitura que ajudam a sintetizar sem perder acesso ao original. Confirmar identidade, corrigir transcrição confrontando o documento, revisar resumo, data, visibilidade e encaminhamento. Não aprovar em lote. O painel sinaliza as pendências conforme as revisões forem sincronizadas.
3. **Projetos:** conferir os campos da planilha e a etapa real; deixar não informada se não houver evidência.
4. **Relatórios:** escolher estudante e destino; família exige seleção de registros gerais revisados. Ler a prévia antes de baixar, conferir o período e evitar compartilhar a versão integral.
5. **Acesso:** validar os quatro membros autorizados. Todos os membros ativos têm acesso integral ao banco, inclusive registros sensíveis; perfis da interface não constituem barreira de segurança. Não convidar novos colegas sem decisão institucional.
6. **Sincronização real:** duas contas autorizadas, em dispositivos/sessões independentes; Administração → Base compartilhada → Teste de sincronização. Enviar sinal A→B e B→A; anotar data, resultado e responsáveis. Não é necessário criar estudantes ou usar contas fictícias no banco real.
7. **Backup:** gerar e verificar a primeira cópia real, em armazenamento autorizado; designar responsáveis pela rotina semanal. Ver [backup e recuperação](BACKUP_E_RECUPERACAO.md).
8. **Homologação:** coordenação aprova o conteúdo e os acessos, confirma que a rotina de backup funciona, registra a autorização institucional de uso e tratamento dos dados. Só então promover o candidato para a versão 1.0.0 definitiva.

## Evidência técnica reproduzível

- `bun run lint` e `bun run build`
- `bun test src`
- `bun run test:rules`
- `bun run test:shared` — somente emulador oficial, dados fictícios
- `bun run test:e2e` — navegação desktop, celular, cadastros, projetos, relatórios
- `bun scripts/build_presentation.mjs /tmp/mentoria-demo.html` e `PRESENTATION_ARTIFACT=/tmp/mentoria-demo.html bun run test:e2e` — apresentação offline (com ativos do repositório)
- `bun scripts/audit_release.ts CAMINHO_PRIVADO` — auditoria agregada e geração/leitura dos três PDFs de cada aluno em memória. Não escreve documentos nem imprime nomes, conteúdos ou identificadores.

## Segurança: revisão das regras

- A autenticação é Google com e-mail verificado e lista staff ativa; os testes incluem contas não cadastradas, revogadas, login diferente de Google, tentativa de autoautorização e falta de carimbo.
- A auditoria não aceita alterações nem exclusões feitas pelo cliente; a identidade do autor é exigida no carimbo e em actorUid. A data e os detalhes enviados pelo cliente não constituem prova forense independente.
- A política atual é deliberadamente colaborativa: qualquer membro ativo pode ler e editar todo o conteúdo, conceder acesso a colegas do mesmo domínio e desativá-los. Contas pessoais (Gmail, Hotmail e afins) não concedem acesso pelo app, nem são liberadas por ele: só pelo console do Firebase. Isso é um risco residual aceito apenas para o escopo de coordenação. Não adicionar professores/apoio enquanto não houver segregação real no servidor.
- As regras limitam campos de alto nível, não validam cada campo aninhado ou todos os limites de texto. Um membro mal-intencionado pode corromper dados ou consumir quotas. O backup, revisão dos membros e política institucional são indispensáveis; não é uma certificação de segurança.
- Não alterar a autorização em produção nem recriar registros para testar. Faturamento, propriedade do projeto e política institucional são decisões do responsável pela escola.

## Convite antigo descontinuado

O endereço institucional não encaminha mais /privado.cipher ao projeto separado de convite cifrado. O deploy antigo pode continuar acessível por seus próprios endereços históricos. Depois de confirmar a cópia real e a autorização da escola, o proprietário deve retirar as implantações antigas que contêm a carga cifrada e revogar os convites anteriormente distribuídos. Não apagar sem assegurar recuperação.

## Critérios de aceite ainda dependentes da equipe

| Critério | Evidência a registrar |
|---|---|
| Revisão pedagógica aprovada | Responsável por turma e conclusão registrada na fila |
| Sincronização real | Dois sinais recebidos em sessões distintas |
| Primeira cópia real | Arquivo e senha sob custódia institucional; verificação OK |
| Permissões e privacidade | Lista de acesso revisada e aprovação institucional |
| Relatórios | Amostra validada pela coordenação antes da entrega às famílias |
