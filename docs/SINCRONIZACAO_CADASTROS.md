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
