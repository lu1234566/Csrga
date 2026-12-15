# Entrega da auditoria Mentoria360

Base revisada: `b7045bc` na `main`. O inventário de planilhas, o JSON real, os documentos vinculados e as credenciais institucionais não foram usados nos testes, publicados ou versionados nesta entrega. Não houve deploy, alteração de permissões, integração de dados reais nem reescrita do histórico.

## Alterações
- **Fase 0:** datas de trabalho em São Paulo, prazos e texto do Radar coerentes, convocação por disciplina, opção Sem turma e aviso de alterações pendentes no cofre. Dependências mortas removidas, validação TypeScript e ESLint da aplicação e das regras.
- **Fase 1:** auditor identifica nomes cruzados entre estudantes conhecidos, taxonomia e datas; conversor exige revisão de todas as pendências, emite exclusivamente um arquivo novo fora do checkout e não associa links suspeitos a estudantes. Cofre migra para IndexedDB cifrado, só após leitura válida da cópia anterior. O acesso a documentos Google não é concedido ou auditado por essas contagens.
- **Fase 2:** registros da Gestão V2 alimentam as visões locais do Painel, Ficha 360°, Kanban e Radar sem gravar duplicatas. Matrícula anual, encaminhamentos, conselho, projetos e apoios aparecem nos painéis correspondentes. Sem sessões não é 0%: a interface não inventa frequência. Navegação azul-marinho, logo fornecida e impressos A4. CSV neutraliza fórmulas.
- **Fase 3:** Firebase mantido e desligado por padrão; login Google em memória, papel e vínculos mantidos pelo servidor, não por e-mail fixo ou seletor do navegador. Escritas autorizadas nos registros não sobrescrevem o estudante. Leituras sensíveis e exportações institucionais habilitadas exigem registro de auditoria no servidor antes da resposta. Acesso direto aos PEIs e alteração de auditoria pelo navegador são negados.

## Evidências locais com dados fictícios
- `bun install --frozen-lockfile`, `bun run lint` e `bun run build`: concluídos. O build emite aviso não bloqueante de tamanho do bundle.
- `bun test`: 27 casos (inclui 12 da política do servidor). `python -m unittest discover -s scripts -v`: 5 casos.
- Chromium: 5 fluxos, incluindo quatro papéis simulados, menu de tablet, filtro/edição, apoio sem sessões, matrícula duplicada, CSV e abertura do cofre após recarga. Testes de navegador não equivalem a autenticação Google real.
- Firestore Emulator: 14 verificações de regras e 5 da callable contra o emulador; a autenticação da callable usa contextos fictícios. Não afirma OAuth, IAM ou deploy institucional.

## Antes de abrir a produção
1. TI deve aprovar origem e ambiente, confirmar residência de dados, retenção, IAM, domínio Google Workspace e perfil de cada papel. Use um projeto de homologação separado; não reutilize a configuração antiga do protótipo.
2. Validar OAuth de ponta a ponta, implantação das regras e Functions no mesmo banco/região, acessos institucionais dos quatro perfis e ACLs de cada documento Google. Revisar a configuração e privilégios legados; remover um arquivo da ponta não o retira do histórico.
3. Definir políticas das operações V2 (incluindo sessões) e impressão familiar antes de liberá-las no modo institucional. Continuam disponíveis nos modos locais conforme as restrições documentadas. Planejar paginação institucional se as coleções ultrapassarem os limites.
4. Ensaiar backup/restauração do banco em ambiente isolado, revisar o saneamento real fora do Git e obter autorização para piloto de duas semanas com uma turma. **Sem homologação ou piloto executado.**
