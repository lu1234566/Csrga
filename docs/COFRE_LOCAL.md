# Cofre local cifrado

Use apenas em navegador, equipamento e origem autorizados pela escola. Não envie a base, inventário nem revisão a serviços externos, ao AI Studio ou ao Git. A base compartilhada não lê o cofre nem envia seus dados para o Firebase: ela é carregada a partir do arquivo JSON, uma única vez, por quem tem acesso.

1. No modo local, selecione o JSON produzido pelo conversor, defina uma senha exclusiva (12 ou mais caracteres) e importe.
2. Salve explicitamente após editar. O indicador e o aviso do navegador sinalizam alterações não salvas; eles não são um backup.
3. Bloqueie ao sair. Abra no mesmo endereço, perfil e navegador com a senha original. Evite editar em abas simultâneas.
4. Mantenha o arquivo de origem em armazenamento privado autorizado. Ele não inclui as edições posteriores. Não há sincronização nem recuperação de senha.

O conteúdo fica cifrado em IndexedDB com AES-GCM-256, derivação PBKDF2-SHA-256 (600 mil iterações), salt e IV aleatórios. Uma cópia legada em localStorage é movida após desbloqueio válido e gravação confirmada. Somente dados cifrados vão para armazenamento persistente; os dados abertos ficam em memória. Limpar dados do site apaga a cópia. A proteção não cobre dispositivo comprometido, scripts da mesma origem nem exposição de tela. Não utilize com dados reais antes da autorização institucional. O cofre não comprova acesso aos links documentais.
