# Segurança institucional e critérios de homologação

O modo demonstração continua padrão. Cloud só é habilitado explicitamente por ambiente. O cofre local não é sincronizado com o Firebase. A base real, credenciais, planilhas, dumps, arquivos de restauração e saídas do conversor não pertencem a este repositório.

## Provisionamento (somente administrador institucional)

1. Configure um projeto Firebase separado de demonstração e testes. Ative Google como provedor e os domínios autorizados corretos. Copie as variáveis públicas do SDK para `.env.local`; nunca coloque credenciais do Admin SDK ou dados estudantis em variáveis Vite.
2. Provisione pelo Admin SDK/console administrativo o documento `institution/policy` com `{domain: "<domínio exato de e-mail institucional>"}`, sem @, e `staff_profiles/{uid}` com `email` exato, `active: true`, `role` dentre os quatro papéis e `classCodes` autorizados. Não existe cadastro por conta própria nem e-mail pessoal privilegiado. Revogue o perfil ou desative a conta por processo administrado.
3. Rules e Functions devem apontar para o mesmo banco. A região atual da callable é us-central1; valide residência de dados e altere ambos os lados de forma coordenada antes da implantação. Em projeto com banco nomeado, configure também `FIRESTORE_DATABASE_ID` nas Functions e ajuste a configuração de implantação das rules para esse banco. Verifique os efeitos de git sync/preview sem habilitar o modo institucional automaticamente.
4. Use credenciais de serviço gerenciadas e acesso mínimo; a callable usa Admin SDK, portanto a checagem de vínculo acontece no código servidor. Nunca execute testes usando o projeto real. Teste inicialmente com emuladores e dados fictícios.

## Fronteira de acesso

- Google verificado + domínio exato + perfil ativo e e-mail correspondente. Na aplicação a troca de papel é apenas demonstração.
- A callable `readInstitutional` serve conjuntos filtrados por turma, valida vínculo de registros ao aluno, minimiza campos, não retorna planilhas/links privados e registra leitura de linha do tempo antes de entregar a resposta. Não há paginação acima de 1.000 documentos por coleção; falha explícita nestes casos.
- Consultas de PEI (coordenação), restrições alimentares (coordenação ou apoio com turmas autorizadas) e pauta de conselho (coordenação ou mentor com turmas autorizadas) usam ações próprias, com registro servidor obrigatório. O acesso direto às coleções sensíveis e a criação/alteração de auditoria pelo navegador são negados. Não se considera que abrir um link externo valide a autorização no Google Drive; suas ACLs exigem validação independente.
- Escritas de registros de linha do tempo, projetos e apoios passam pelas rules, usam escopo de turma/aluno, verificam campos e preservam `createdAt` em atualizações, sem alteração concorrente do documento do estudante. Cadastros e alterações de turmas exigem revisão específica do administrador.
- Cobertura não inclui governança institucional de todos os módulos V2, IAM, retenção/limpeza de auditoria, paginação ou política de recuperação. Auditoria não é inviolável para contas Admin SDK; em produção restrinja e monitore as permissões de operadores. Não cadastre dados reais enquanto esses controles e a base legal não forem aprovados.

## Matriz defensiva de testes

1. Sessão anônima não lê dados.
2. E-mail não verificado não estabelece sessão.
3. E-mail fora do domínio não estabelece sessão.
4. Provedor diferente de Google não estabelece sessão.
5. Perfil ausente/inativo ou com e-mail divergente não estabelece sessão.
6. Professor vinculado recebe somente a turma associada.
7. Escrita não pode declarar autor diferente do autenticado.
8. Documento filho não pode referir turma divergente ou aluno inexistente.
9. Atualização não pode alterar `createdAt`, identificador do aluno ou a turma.
10. Cliente não lê PEI diretamente nem cria/edita registro de auditoria.
11. Ocorrência/restrição não aparece em conjuntos de outros papéis.
12. Exportação autorizada gera auditoria antes de retornar; falta de acesso ou falha no registro nega a resposta.

`node --test functions/policy.test.cjs` testa a política pura com dados sintéticos. Não equivale a testes em emulador, de permissões IAM, nem homologação. A suíte das regras é separada e valida acessos sintéticos reais no Firestore Emulator: `firebase emulators:exec --project demo-mentoria360 --only firestore "node --test functions/firestore.emulator.cjs"`, com Firebase CLI, Java e `@firebase/rules-unit-testing` instalados. É possível também apontar `FIRESTORE_EMULATOR_HOST=127.0.0.1:<porta>` para o JAR oficial já iniciado. A suíte rejeita hosts não locais e usa somente o projeto fictício. Faça ensaio de backup/restauração numa instância isolada (contagens, hash dos artefatos, amostragem e política de acesso), depois piloto institucional autorizado com turma única por duas semanas. Não iniciar piloto com base real por conta de uma passagem em lint/build.

O histórico Git não foi reescrito: o e-mail de bootstrap e a configuração anteriormente versionados podem continuar acessíveis em commits históricos. Remover o bootstrap no código não substitui revisão de privilégios, regras já implantadas e eventual restrição/rotação de credenciais do projeto anterior.

A suíte `node --test functions/callable.emulator.cjs` valida a callable contra o Firestore Emulator real (Auth simulado por contexto de teste, sem Google/HTTP), com `FIRESTORE_EMULATOR_HOST` local, e verifica vínculo atual e os documentos de auditoria no banco. Instale as dependências do servidor com `npm ci --prefix functions` sob Node 22. No navegador, login institucional usa os tokens apenas em memória: recarregar a página exige nova sessão.
