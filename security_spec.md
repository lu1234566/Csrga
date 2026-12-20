# Segurança da base compartilhada e critérios de homologação

O modo demonstração continua padrão. A base compartilhada só é ligada explicitamente por ambiente (`VITE_ENABLE_INSTITUTIONAL_MODE=true` e a configuração pública do Firebase). O cofre local e a versão por convite não são sincronizados com o Firebase. A base real, credenciais, planilhas, dumps, arquivos de restauração e saídas do conversor não pertencem a este repositório.

## Provisionamento (somente administrador da escola)

Passo a passo em [docs/BASE_COMPARTILHADA.md](docs/BASE_COMPARTILHADA.md). Em resumo:

1. Projeto Firebase exclusivo, com Google como único provedor e o domínio do site entre os domínios autorizados. As variáveis `VITE_FIREBASE_*` são públicas; nunca coloque credenciais do Admin SDK, chaves de serviço ou dados estudantis em variáveis Vite.
2. Publique [`firestore.rules`](firestore.rules) no banco padrão.
3. Crie à mão um único documento `staff/{e-mail em minúsculas}` com `{email, name, active: true}` para a primeira pessoa. As demais são liberadas pelo site, em Administração › Equipe.
4. Nunca execute testes usando o projeto real. Os testes usam somente os emuladores, com o projeto `demo-mentoria360`, contas e dados fictícios.

## Fronteira de acesso

- **Identidade:** conta Google com e-mail verificado (`sign_in_provider == google.com`). Sessão anônima, e-mail não verificado ou outro provedor não leem nem gravam nada.
- **Autorização:** existir `staff/{e-mail}` com `active == true`. Não há cadastro por conta própria. Quem está ativo pode liberar outra pessoa, mas só com e-mail do mesmo domínio que o seu e nunca de um provedor pessoal (Gmail, Hotmail, Outlook, Yahoo, iCloud e afins: essas só pelo console; pelo app só podem ser renomeadas ou desativadas), só com os campos `email`, `name`, `active` e `_by`, e sem desativar a própria conta. Documentos `staff` não podem ser apagados (a revogação é `active: false`). O site observa o próprio documento e encerra a sessão quando o acesso é retirado.
- **Escopo:** todas as pessoas ativas leem e editam a base inteira, inclusive PEI, saúde, ocorrências, notas restritas e transcrições. O perfil escolhido no topo (coordenação, mentoria, professor, eventos) organiza as telas e os relatórios, mas **não** é uma restrição no servidor. Use a lista `staff` só para a equipe que pode ver tudo.
- **Gravações:** cada documento gravado leva `_by == uid` de quem gravou e `_at` inteiro; documentos acima de 60 campos são recusados. Estudantes, turmas, registros e demais itens podem ser apagados por quem tem acesso; `meta/dataset` não. `audit_logs` só aceita inclusão com `actorUid == uid`: ninguém edita nem apaga entradas pelo site. Gravações concorrentes em campos diferentes do mesmo item se preservam; no mesmo campo, vale a última.
- **Navegador:** login só na aba (`browserSessionPersistence`), cache do Firestore só em memória. Nada da base fica gravado no computador depois de fechar a aba. A CSP do Vercel libera somente os domínios do Google necessários para login e Firestore.
- **Importação:** a auditoria trazida no arquivo não é gravada no banco (as regras exigem `actorUid` de quem grava); a importação registra uma entrada própria.
- **Limites conhecidos:** sem paginação além das últimas 200 entradas de auditoria; sem backup automático no plano gratuito (há cópia manual em Administração); a auditoria registra a conta que gravou, mas uma pessoa com acesso pode apagar itens (não auditoria) ou sobrescrever campos. Contas com papel administrativo no projeto Firebase (console/Admin SDK) ignoram as regras: restrinja e revise esses papéis.

Não cadastre dados reais enquanto a base legal (LGPD), a finalidade, a guarda e a lista de acesso não forem aprovadas pela escola.

## Matriz defensiva de testes

Coberta por `bun run test:rules` (Firestore Emulator, 18 casos):

1. Sessão anônima não lê dados.
2. E-mail não verificado não lê dados.
3. Provedor diferente de Google não lê dados.
4. Conta fora da lista, ou com `active: false`, não lê nem grava.
5. Pessoa ativa lê e grava itens com `_by` próprio e `_at` inteiro.
6. Gravação com `_by` de outra pessoa ou sem `_at` é recusada.
7. Documento acima do limite de campos é recusado.
8. Coleção fora da lista é recusada; `meta/dataset` não pode ser apagado; itens comuns podem.
9. Auditoria: inclusão só com `actorUid` próprio; edição e exclusão recusadas.
10. Liberação de acesso: só mesmo domínio, ID em minúsculas igual ao e-mail, campos permitidos, sem autodesativação e sem exclusão. Conta pessoal não libera outra conta pessoal; só renomeia quem já está ativo ou desativa.
11. Cada pessoa lê o próprio documento `staff` mesmo antes de estar ativa (para a tela "ainda não tem acesso"), e não lê nem lista os das outras.

Coberta por `bun run test:shared` (Auth + Firestore Emulator e navegador, 13 cenários): contas sem acesso e de outro domínio barradas; importação inicial; liberação pela Equipe; duas pessoas editando, cadastrando e registrando ao mesmo tempo, nos dois sentidos; edição simultânea de campos diferentes do mesmo estudante; formulário de cadastro aberto enquanto outra pessoa salva, sem desfazer a mudança dela; edição sem conexão enviada ao reconectar; exclusão; matrículas e histórico; recarregar mantém tudo e a auditoria registra as duas contas; desativação fecha a sessão da pessoa na hora e após recarregar; cópia de segurança baixada e importada de volta numa base vazia, com os registros detalhados.

Esses testes não equivalem a homologação: não cobrem OAuth real, IAM do projeto, residência de dados, backup e restauração nem piloto. Faça um piloto autorizado com uma turma antes de usar a base inteira. Não iniciar piloto com base real por conta de uma passagem em lint/build.

O histórico Git não foi reescrito: o e-mail de bootstrap e a configuração anteriormente versionados podem continuar acessíveis em commits históricos. Use um projeto Firebase novo para a base compartilhada e revise os privilégios de projetos anteriores.
