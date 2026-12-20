# Convite online cifrado — 15/12/2026

> **Retirado em 20/12/2026.** A coordenação passou a usar a [base compartilhada](BASE_COMPARTILHADA.md). O arquivo `privado.cipher` foi apagado do projeto de armazenamento e o site não o redireciona mais; links de convite antigos não abrem nada. O texto abaixo fica como registro de como funcionava.

## Objetivo
Apresentar o conteúdo real à coordenação em seus dispositivos, sem conta individual. O endereço base da produção abre uma tela restrita; o convite completo possui um fragmento `#acesso=...` contendo uma chave aleatória de 256 bits. Não adicione a chave ao Git, código, variável de ambiente, URL de consulta, logs ou ferramentas de monitoramento. Compartilhe somente com pessoas autorizadas, pelo canal institucional permitido.

## Arquitetura
- O modo de produção por convite é ligado por `VITE_PRIVATE_LINK_MODE=true`. Builds locais e testes comuns continuam fictícios por padrão.
- A carga JSON privada é comprimida e cifrada com AES-GCM-256, IV aleatório e dados autenticados. A chave e carga são geradas em arquivos novos e distintos fora do checkout pelo script `scripts/encrypt_private_invitation.py`. Nenhum dado, chave ou carga cifrada fica no Git.
- O projeto Vercel de armazenamento contém apenas ciphertext e arquivos gerais de configuração; a aplicação principal reescreve `/privado.cipher` para esse armazenamento. O navegador valida e decifra em memória, sem enviar a chave nem os dados em claro. Removemos o fragmento da barra após a leitura e bloqueamos novas sessões sem a chave.
- A política CSP da publicação limita rede e scripts à própria origem; o modo de convite desliga Firebase e cofre persistente. O conteúdo é aberto no papel coordenação, com relatórios integrais e transcrições. Edições na sessão são **temporárias**, não são sincronizadas nem gravadas em servidor ou cofre.
- Para trocar a base, cifre um arquivo novo com uma chave nova, publique apenas a carga cifrada na origem de armazenamento e distribua o novo convite. Uma chave anterior não abre a carga nova. Não há revogação individual e cópias previamente baixadas não podem ser apagadas remotamente.
- A versão por convite é uma fotografia de 15/12/2026, não homologação de segurança institucional. Possuir o link completo concede acesso; não encaminhe a terceiros. A chave pode ser copiada por software/dispositivo comprometido e links armazenados em histórico de mensagens. Não há logs confiáveis de identidade, e relatórios baixados ficam sem senha. A implantação institucional futura deve usar autenticação e perfis autorizados.

## Validação
- Instalação congelada, lint, build normal e build modo convite: OK.
- Bun 42 testes, Python 7 testes: OK (sintéticos).
- Chromium em 390 px com carga fictícia: sem chave, chave inválida, chave correta, fragmento removido, nenhuma requisição com a chave, encerramento da sessão: OK.
- A carga real cifrada foi verificada por round-trip criptográfico local; nenhum conteúdo real foi usado em testes de navegador.
- Suite de navegador normal: 21/22 na primeira execução; 1 timeout ao abrir roteiro do conselho, aprovado isoladamente na repetição (22 cenários ao todo aprovados, uma execução instável registrada).
