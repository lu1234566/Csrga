# Mentoria360 — planejamento V2 e critérios de aceite

## Escopo desta branch
O repositório existente utiliza React/Vite e Firebase, não Next.js/Supabase. Preservamos a stack e as telas originais. A nova área Gestão V2 é um protótipo funcional em memória, com 19 tipos de registro, cadastro e edição, filtros por estudante/ano, histórico de matrículas, cálculo de frequência por sessões e exportação de resumos CSV selecionados. Não é um sistema em produção; não sincroniza, não carrega cache antigo e não aceita login nesta versão. Somente dados sintéticos. Não substituir o sistema oficial.

## Matriz de rastreabilidade
| Requisito | Entrega nesta branch | Aceite ainda necessário |
|---|---|---|
| Cadastro permanente / matrícula anual | registros anuais ligados ao ID existente, promoção individual preparada | cadastro/transferência em lote e integração do diretório, matrícula vigente e anos anteriores |
| Mentoria, família, coordenação, ocorrências | formulários separados, data e responsáveis | vincular tarefas a registros por FK, agenda, anexos e devolutivas |
| Apoios | indicação + sessões com validação de vínculo, frequência computada | migrar indicações antigas sem inferir presença, evolução por disciplina |
| Inclusão/PEI | planos e adaptações separados, acesso demonstrativo | objetivos relacionais, revisões imutáveis, ciência por professor e isolamento real |
| Conselho | registro por trimestre e encaminhamento | conselho coletivo, ata, fluxo de aprovação, importação de médias |
| College | universidade/curso, requisitos, prazo, oferta e status | catálogo, bolsas estruturadas, deduplicação de divulgações, relatórios |
| PP / CAS / EE | formulários e status próprios | múltiplos marcos, entrevistas, supervisores e evidências versionadas; validar regras IB da escola |
| TOK / IA | cadastro de entregas | cronograma, critérios e responsável por componente |
| Projetos / Clubs / Olimpíadas | registros por estudante, edição e participação; CSV resumido | entidades coletivas, inscrições, presença, premiação e certificados |
| Recursos / documentos | registro com URL HTTPS | revisão de acesso Drive, importação e histórico, documentos restritos |
| Radar e tarefas | contagem de prazos no V2 | notificações autorizadas, prioridades e integração com Radar |
| Relatórios | filtros e CSV limitado | PDF, XLSX, relatório de encerramento e revisão de privacidade |
| ETL | inventário local de células, links, comentários, fórmulas e inconsistências | revisão humana, identificação de vínculos, mapeamento e importação transacional |
| Segurança | isolamento do protótipo da nuvem e do cache | autenticação institucional, autorização por escopo no servidor, auditoria real, backup e restauração |

## Modelo de produção (a implementar após autorização institucional)
Separar identidade permanente e matrículas anuais: students, academicYears, terms, classes, enrollments. Associar perfis de equipe a atribuições por turma, disciplina, aluno e função. Armazenar meetings, meetingParticipants, timelineRecords, actionItems (um responsável/prazo/status por ação), supportReferrals, supportSessions, supportAttendance, peiPlans, peiGoals, peiAdaptations, peiReviews, acknowledgements, councils, councilContributions, decisions, universities, applications, admissionOffers, personalProjects, casExperiences, casReflections, extendedEssays, supervisionSessions, ibDeliverables, projects, projectParticipants, clubs, clubMemberships, clubSessions, olympiadEditions, olympiadParticipations, awards, resources, legacyLinks, attachments, auditEvents e importBatches. Campos de saúde, família, PEI clínico e ocorrência ficam em documentos separados e acesso mínimo.

## Segurança — bloqueadores do piloto real
- Autorização institucional, avaliação de tratamento dos dados e fornecedores, retenção, exclusão e resposta a incidentes.
- Identidade Google institucional verificada e lista de usuários pré-aprovados; eliminar bootstrap por conta pessoal e criação de perfis privilegiados pelo cliente.
- Não confiar em seletor de papel, localStorage, dados do cliente ou logs enviados pelo navegador como prova de segurança. Regras do Firestore atuais são legado e não foram homologadas.
- Regras/testes no emulador: negar por padrão, exigir matrícula/atribuição correspondente; professor recebe apenas adaptações pertinentes, equipe de eventos recebe somente dados alimentares necessários. Logs confiáveis por backend, inclusive exportações e leituras restritas; acesso e revogação verificados.
- Testar backups e restauração, permissões diretas por API, consultas restritas, exclusão/retenção e links do Drive. Sem deploy, credenciais ou dados reais no Git.
- No piloto, usar ambiente isolado e dados fictícios. Somente depois de aprovação dos testes e instituição, liberar dados reais.

## Migração sem perda
Inventariar os arquivos originais localmente com hash SHA-256. Não excluir colunas só pelo nome. Não presumir que 93 linhas nominais sejam 93 matrículas ativas; reconciliar com a lista oficial. Não assumir que campo vazio seja negativo. Preservar comentários, fórmulas, anotações, links órfãos e colunas extras. Manter classificação pendente para links inconsistentes e identificar o dono por validação humana. Não acessar os Google Docs automaticamente. O script gera inventário, não importação; revisar os vínculos, regras de normalização, duplicidade, mapeamento, permissões, rollback e reconciliação pós-importação antes da gravação.

Executar em ambiente privado autorizado, fora do repositório (Python 3.10+):
```sh
python -m pip install openpyxl
python scripts/audit_import.py arquivo1.xlsx arquivo2.xlsx arquivo3.xlsx --output /pasta-privada/inventario.json
python -m unittest discover -s scripts -p 'test_*.py'
```
O JSON contém dados pessoais: nunca compartilhar ou versionar. A opção de saída exige arquivo novo. Os totais não equivalem a validação de acesso dos documentos.

## Testes e liberação
Executar bun install --frozen-lockfile, bun run lint, bun run build, bun test; validar no navegador por perfil, incluindo navegação, edição, filtro, frequência sem sessão, matrícula duplicada, CSV e troca de papel. Testar o script com dados fictícios. Não considerar os testes executados até haver resultados. A branch é para revisão, sem merge automático.
