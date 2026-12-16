# Cadastro compartilhado — candidato de homologação

O cadastro individual e a importação Excel / CSV continuam disponíveis. A confirmação no
modo institucional agora usa uma transação Firestore. A mesma base serve a todas as contas
autorizadas; em outro dispositivo, use **Atualizar lista institucional** ou entre novamente.
O modo de demonstração, o cofre local e o convite cifrado **não** gravam nessa base.

## Escolha do armazenamento e limites
- O Blob privado já conectado não autentica usuários do aplicativo nem oferece, sozinho,
  autorização por perfil. A sincronização do cadastro não grava um segundo arquivo de alunos
  no Blob: usa o Firebase institucional já existente e preserva uma única lista gravável.
- O servidor verifica login Google verificado, domínio e perfil institucional ativo de coordenação.
  O lote é atômico e aceita até 490 estudantes; a lista institucional mantém o teto existente
  de 1.000. Nome/turma/ano, RA e e-mail são verificados no servidor. O cliente não pode criar
  diretamente nem alterar os campos de identidade utilizados no controle de duplicidade.
- Repetições do mesmo pedido retornam o comprovante existente. Uma revisão do pedido não é
  repetição. A gravação e o registro de auditoria ocorrem juntos. A auditoria não contém os
  nomes, RAs ou e-mails dos alunos.
- Este recurso não migra a base cifrada antiga e não sincroniza outros formulários, Gestão V2
  ou SAT. Não importe dados pessoais em deploy público, prévias, Git ou dados de teste.
  Não reutilize o endereço de convite antigo como autenticação.

## Portão de produção (não executado automaticamente)
1. Com a escola, confirmar projeto e região Firebase, domínio e contas nominais aprovadas.
   Provisionar perfis via responsável institucional e habilitar login Google. Os testes locais
   devem usar projeto de demonstração e dados fictícios. Não presumir que um projeto antigo
   seja o destino institucional autorizado.
2. Homologar regras Firestore e callable no projeto de teste. Para o deploy autenticado,
   desligar o modo convite nessa implantação, configurar VITE_ENABLE_INSTITUTIONAL_MODE e
   VITE_FIREBASE_* e compatibilizar a CSP com os hosts exatos do projeto Google/Firebase
   que forem efetivamente usados (a CSP atual tem connect-src 'self'). Não afrouxar a
   CSP da demonstração geral.
3. Antes de usar a base oficial, testar login permitido, conta sem perfil, perfil não coordenador,
   cadastro individual e lote, duplicidade, falha de rede e leitura em dois navegadores independentes.
   A prova de persistência exige consultar o mesmo cadastro a partir da segunda sessão.
4. Só então migrar os registros autorizados pela escola para a base institucional, usando processo
   separado de importação e validação. Tratar o convite anterior separadamente: acesso pelo
   link completo não equivale a controle nominal. Não desativar origem ou links sem combinar
   a transição com os responsáveis.

## Homologação isolada com Firebase
- O fluxo real da aplicação (botão de login Google, função callable e Firestore) pode
  ser exercitado em localhost com as contas fictícias do emulador. Instale as
  dependências da raiz com `bun install --frozen-lockfile` e as de Functions com
  `npm ci --prefix functions`. Com Firebase CLI, Java e Chromium instalados, execute:
  `firebase emulators:exec --only auth,firestore --project demo-mentoria360 "node functions/http-emulator.cjs"`.
- O modo de teste só é habilitado pelo servidor de desenvolvimento, em
  127.0.0.1, no projeto fictício `demo-mentoria360`. Não é executado no build.
- Para a implantação institucional separada, gere a configuração de hospedagem em um
  arquivo novo com `node scripts/institutional_vercel.mjs <id-firebase-aprovado> <arquivo-novo.json>`.
  Ela abre os destinos necessários do Firebase, não inclui o redirecionamento da base cifrada
  e não modifica `vercel.json` da demonstração. Revise a rede no piloto: o modelo supõe
  o domínio Firebase Auth padrão e as Functions em `us-central1`. Autorize no Firebase
  apenas o host institucional escolhido; teste o login Google real nesse host antes de
  qualquer importação oficial.
- Cloud Functions para Firebase em produção exige o [plano Blaze](https://firebase.google.com/docs/functions/get-started#deploy-functions-to-a-production-environment).
  Não habilite faturamento sem autorização institucional. O emulador não exige plano pago.

## Alternativa Spark: executar as operações institucionais no Vercel
Este caminho mantém Firebase Authentication e Firestore, mas troca as Cloud Functions pelo
endpoint POST `/api/institutional`. O servidor reutiliza as mesmas regras de perfil, validação,
transações e auditoria. Não transforma o convite em login, nem abre as regras do Firestore.
A API fica desativada por padrão e em qualquer Preview.

### Antes de configurar a nuvem
- Usar um projeto Vercel separado, em uma conta cujo plano permita uso institucional.
  Não ativar o endpoint com dados reais em prévias ou em projeto do convite antigo.
- Confirmar domínio de login e equipe nominal. Configurar contas aprovadas em
  `institution/policy` e `staff_profiles/{uid}`, via administrador do projeto.
  A política aceita `domains` (lista de domínios exatos) e, opcionalmente,
  `personalEmail` (uma única conta Google verificada, não um domínio). O formato
  anterior `domain` continua aceito se `domains` não for informado. Em ambos os
  casos, cada usuário, inclusive o pessoal, ainda precisa de perfil ativo vinculado
  ao seu UID. Não versione a política real nem conceda acesso só pelo domínio.
- Criar uma conta de serviço dedicada apenas nesse projeto Firebase, sem chave JSON;
  conceder o mínimo necessário para ler/escrever documentos do Firestore. Não conceder
  Owner, Editor, administração do Firebase Auth, ou acesso a outros projetos.
- Configurar [federação OIDC Vercel → Google Cloud](https://vercel.com/docs/oidc/gcp):
  habilitar as APIs IAM Credentials e STS necessárias; conferir o emissor do time, a
  audiência exata `https://vercel.com/<time>` e mapear `google.subject=assertion.sub`.
  Condicionar o provedor ao ID do time, ID do projeto Vercel e
  `assertion.environment == 'production'`. Na conta de serviço, conceder
  `roles/iam.workloadIdentityUser` ao principal do assunto exato
  `owner:<time>:project:<projeto>:environment:production`, dentro do pool dedicado.
  Nunca conceder a todo o pool, ao time inteiro ou ao ambiente Preview.
- Configurar o nome público do app, a origem HTTPS exata e os domínios permitidos no
  Firebase Authentication. Gerar o arquivo de implantação isolado:
  `node scripts/institutional_vercel.mjs <projeto-firebase> vercel.institutional.json vercel`.
  Não há redirecionamento para a base cifrada nesse arquivo.

### Configuração (só no destino institucional)
- Front-end: parâmetros `VITE_FIREBASE_*` do app Web, `VITE_PRIVATE_LINK_MODE=false`,
  `VITE_ENABLE_INSTITUTIONAL_MODE=true`, `VITE_FIREBASE_TRANSPORT=vercel`.
- Função: `MENTORIA_INSTITUTIONAL_API=true`, `MENTORIA_FIREBASE_PROJECT`,
  `MENTORIA_ORIGIN`, `GCP_PROJECT_NUMBER`, `GCP_WIF_POOL`, `GCP_WIF_PROVIDER` e
  `GCP_ROSTER_ACCOUNT`. Nunca salvar token OIDC, senha ou chave de serviço no Git.
- O Firestore pode ficar inicialmente fechado ao cliente para validar apenas login,
  leitura autorizada e cadastros no servidor. Para as outras operações já existentes
  que usam o SDK do navegador, publicar as regras revisadas antes de já as anunciar
  como funcionais. A revisão não migra a base antiga.
- Só considerar a nuvem validada após as credenciais federadas funcionarem na
  implantação escolhida e depois de login Google real e releitura em um segundo
  navegador com conta autorizada. Conta sem perfil e origem de Preview devem falhar.

Teste local sem serviços pagos:
`MENTORIA_TEST_TRANSPORT=vercel firebase emulators:exec --only auth,firestore --project demo-mentoria360 "node functions/http-emulator.cjs"`.
Exercita a API HTTP com tokens fictícios e Firestore emulado. Não é um teste da
federação na nuvem ou da tela real de consentimento.
