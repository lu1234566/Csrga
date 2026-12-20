# Base compartilhada da coordenação

Cada pessoa da coordenação entra com a própria conta Google da escola. O que alguém cadastra ou corrige (estudante, registro na linha do tempo, equipe, matrículas, decisões do conselho) é salvo no Firestore da escola. Aparece na hora para quem estiver com o site aberto e continua lá no próximo acesso.

## Como funciona

- **Quem entra:** só contas Google com e-mail verificado que constem na lista de acesso (`staff/{e-mail}`) com `active: true`. Conta fora da lista vê "ainda não tem acesso". Não há cadastro por conta própria.
- **Quem libera:** quem já tem acesso libera outra pessoa em Administração › Equipe, informando o **E-mail Google da escola**. A liberação só aceita e-mails do mesmo domínio de quem está liberando. Contas pessoais (Gmail, Hotmail, Outlook, Yahoo, iCloud e afins) nunca são liberadas pelo site: só no console do Firebase, como a primeira pessoa. Pelo site, uma conta pessoal que já tem acesso pode ter o nome corrigido ou ser desativada. Ninguém consegue desativar a própria conta. Quando alguém é desativado, a sessão dessa pessoa é fechada na hora.
- **Salvamento:** automático. O topo mostra **Salvo**, **Salvando…**, **Sem conexão: aguardando** ou **Não salvo**. Sem internet, as alterações ficam na aba e são enviadas quando a conexão volta. Fechar a aba com algo pendente pede confirmação.
- **Edição ao mesmo tempo:** cada estudante e cada registro é um documento separado. Duas pessoas mexendo em estudantes diferentes, ou em campos diferentes do mesmo estudante, não se atrapalham. O formulário de editar cadastro grava só os campos que a pessoa mudou: se outra pessoa salvar o mesmo cadastro enquanto ele está aberto, os campos não mexidos passam a mostrar a versão nova e um aviso explica isso. Se as duas mudarem o mesmo campo, vale a última gravação.
- **Auditoria:** cada gravação leva a conta que gravou. O registro de auditoria só aceita inclusões: ninguém edita nem apaga entradas antigas pelo site.
- **Cópia de segurança:** em Administração › Base compartilhada, **Baixar cópia de segurança** gera um JSON no mesmo formato da importação, com a base e os registros detalhados. O download fica na auditoria. Se a base for perdida, essa cópia é importada de novo numa base vazia (passo 8 abaixo). A auditoria antiga não volta para o banco, porque as regras só aceitam entradas em nome de quem grava: ela continua no arquivo, e a importação ganha uma entrada própria.
- **Sessão:** o login vale só para a aba aberta. Ao fechar o navegador, é preciso entrar de novo. Os dados não ficam gravados no computador.

## Colocar no ar (uma única vez, por quem administra o Google da escola)

1. Em [console.firebase.google.com](https://console.firebase.google.com), crie um projeto exclusivo para o Mentoria360 (plano gratuito Spark).
2. **Authentication › Método de login:** ative **Google**. Em **Configurações › Domínios autorizados**, adicione o endereço do site (ex.: `mentoria-five-tau.vercel.app`).
3. **Firestore Database:** crie o banco no modo produção, de preferência na região `southamerica-east1` (São Paulo). A região não muda depois.
4. **Firestore › Regras:** cole o conteúdo de [`firestore.rules`](../firestore.rules) e publique.
5. **Firestore › Dados:** crie a coleção `staff` com um documento cujo ID é o seu e-mail da escola **em minúsculas**, com os campos `email` (o mesmo e-mail, texto), `name` (seu nome, texto) e `active` (booleano, `true`). É a única liberação feita à mão; as demais são feitas pelo site.
6. **Configurações do projeto › Seus apps › Web:** registre um app web e copie `apiKey`, `authDomain`, `projectId` e `appId`. Esses valores são públicos (não são senhas).
7. No Vercel, defina `VITE_ENABLE_INSTITUTIONAL_MODE=true` e as quatro variáveis `VITE_FIREBASE_*`. Remova `VITE_PRIVATE_LINK_MODE` (ou deixe `false`). Publique de novo.
8. Entre no site com a sua conta. A base aparece vazia: em **Importar para a base compartilhada**, escolha o arquivo JSON da base privada. A importação acontece uma vez só; depois todos trabalham na mesma base.
9. Em Administração › Equipe, cadastre as outras pessoas com o e-mail da escola.

## Limites do plano gratuito

O plano Spark permite 50 mil leituras e 20 mil gravações por dia. A base atual tem cerca de 110 documentos. Cada abertura do site lê a base inteira mais as últimas 200 entradas de auditoria (algumas centenas de leituras), o que dá folga para mais de cem aberturas por dia. Edições gravam só o que mudou. Ao atingir o limite, o site avisa ("limite diário... foi atingido") e volta a gravar no dia seguinte.

## Testes

Os testes usam somente os emuladores oficiais do Firebase, com o projeto fictício `demo-mentoria360`, contas fictícias e dados fictícios. Nunca use o projeto real em testes.

```sh
bun run test:rules    # regras do Firestore (18 casos)
bun run test:shared   # navegador: login, importação, edição simultânea, offline, exclusão, revogação, cópia de segurança (13 cenários)
```

Ambos precisam de Java instalado. O segundo usa o mesmo Chromium da suíte `test:e2e`.

## O que a escola ainda precisa decidir

- Base legal (LGPD), finalidade, prazo de guarda e quem pode ter acesso. Todas as pessoas liberadas veem a base inteira, inclusive PEI, saúde e ocorrências; o perfil escolhido no topo organiza as telas, mas não restringe o acesso.
- Backup: o plano gratuito não tem cópia automática (a exportação gerenciada do Firestore exige o plano Blaze). Definam quem baixa a **cópia de segurança** pelo site, com que frequência (sugestão: toda sexta-feira) e onde ela fica guardada: o arquivo tem todos os dados, sem senha.
- Quem administra o projeto Firebase e revisa a lista `staff`.
