# Backup e recuperação · Mentoria360

## Rotina semanal (e antes de importações ou alterações grandes)

Responsável: coordenação designada pela escola. Defina um dia fixo e um segundo responsável para substituição.

1. Combine uma pausa nas edições. Abra o Mentoria360 com a conta institucional e confira **Salvo**.
2. Vá a **Administração → Base compartilhada → Backup e recuperação**.
3. Defina uma senha exclusiva (mínimo 16 caracteres), confirme e clique **Baixar backup cifrado**.
4. Salve o arquivo `.m360backup` somente no armazenamento institucional autorizado. O arquivo é cifrado no navegador com AES-GCM 256 e chave derivada por PBKDF2-SHA-256 (600 mil iterações, sal e nonce aleatórios). Guarde a senha em local institucional separado e controlado.
5. Na seção **Verificar arquivo**, selecione o arquivo baixado e informe a senha. Confira a confirmação, data, projeto e quantidade de estudantes e documentos. Anote o resultado no controle institucional. A verificação não grava nada no Firebase.
6. Mantenha cópias de datas diferentes conforme o prazo de guarda definido pela escola. Não use e-mail, mensageiros, Drive pessoal, GitHub ou armazenamento público para guardar arquivos de estudantes.

A cópia lê duas vezes todas as coleções usadas pelo aplicativo, incluindo as entradas de auditoria além das últimas 200 exibidas no site, equipe, permissões, pacotes de origem e marcador técnico. Se as duas leituras divergirem, a cópia é recusada. Não é um snapshot transacional; deve ser realizada sem edições simultâneas. Não inclui contas/senhas/tokens do Google, configurações IAM, regras ou índices (as regras e o código estão no Git).

No plano Spark não foi ativado faturamento nem exportação gerenciada. A [exportação gerenciada e agendada do Firestore](https://firebase.google.com/docs/firestore/solutions/schedule-export?hl=pt-br) precisa de faturamento. Este fluxo é manual e não garante cobertura se a equipe não executar a rotina.

## Ensaio de recuperação

O script `scripts/rehearse_backup.ts` foi criado para um projeto demo-* **vazio**, usando somente um emulador local. Ele verifica a senha, recria os documentos e compara as contagens por coleção. Use dados fictícios em testes; uma cópia real só deve ser ensaiada em máquina e ambiente aprovados pela escola, sem rede pública e sem sincronização de pastas.

```sh
# Terminal 1 — emulador, sem produção
bunx firebase-tools@14 emulators:start --project demo-mentoria360 --only firestore
# Terminal 2 — informe a senha em ambiente privado (não grave no histórico)
read -rs MENTORIA_BACKUP_PASSWORD
export MENTORIA_BACKUP_PASSWORD
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 bun scripts/rehearse_backup.ts arquivo.m360backup demo-recuperacao
unset MENTORIA_BACKUP_PASSWORD
```

O script recusa ambiente não local, destino fora de demo-* e qualquer coleção conhecida já preenchida. Se houver falha no meio, use outro ambiente de ensaio vazio; não apague a origem.

## Incidente real

1. Suspenda temporariamente as edições e preserve a base atual. Não use a importação inicial do app para substituir os dados atuais.
2. Verifique a cópia cifrada mais recente, compare datas e contagens com o controle de qualidade.
3. Em um projeto de recuperação separado, controlado pela escola, instale as regras e autenticação Google apropriadas **antes** de copiar dados. A recuperação real precisa de administrador Firebase/IAM autorizado: use o conteúdo portátil do backup validado e o SDK Admin/REST autenticado para recriar documentos, preservando IDs e carimbos. O ensaio possui o mapeamento JSON → tipos Firestore, inclusive Timestamp. Não reative automaticamente acessos de um backup antigo: valide a lista `staff` com a escola.
4. Valide contas autorizadas, PDFs, contagens e integridade. Compare com a base atual, incluindo registros posteriores à data da cópia, antes de decidir sobre reconciliação.
5. Só depois de aprovação institucional, configure o aplicativo para apontar à base recuperada. Preserve a origem até confirmação da recuperação. A restauração em produção não é acionável pelo site para evitar sobrescrita acidental.

## Limites

Sem a senha, a cópia não pode ser aberta. Não substitui a política institucional de retenção, um backup automático gerenciado ou recuperação pontual. Teste a recuperação periodicamente. Não há configuração de faturamento ou mudança de regras nesta entrega.
