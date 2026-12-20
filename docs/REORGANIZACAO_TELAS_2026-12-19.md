# Reorganização em seis telas (19/12/2026)

## Por quê
A navegação anterior tinha várias portas para a mesma informação (Caderno, Ficha 360°, Radar, Kanban, Gestão V2, Governança). Quem usava precisava saber em qual delas estava cada coisa. A lógica (`src/lib`) e seus testes foram mantidos; as telas foram refeitas para responder uma pergunta cada.

## As seis telas
| Tela | Pergunta que responde | O que tem |
| --- | --- | --- |
| **Início** | O que precisa de atenção hoje? | Busca de estudante, indicadores clicáveis (prazos vencidos, próximos 7 dias, sem conversa, conselho sem apoio), lista de próximos passos com responsável e prazo, cobertura de conversa por turma. |
| **Turmas** | Como está cada estudante da turma? | Grade com último contato (mentoria, família, college), próximo passo, projeto e sinais; filtros, ordenação e meta de conversa; botão **Registrar** por linha; abas **Projetos IB** e **Registros detalhados**. |
| **Estudante** | O que sei sobre esta pessoa? | Busca com “Abertos recentemente”; ficha com linha do tempo, projetos e conselho, apoios e cuidado, documentos, planilha de origem e registros detalhados; anterior/próximo da turma. |
| **Conselho** | Quem precisa de apoio e o que foi decidido? | Sinalizados sem apoio (convocar por disciplina), decisões com responsável e prazo, pauta para imprimir. |
| **Relatórios** | O que preciso entregar? | Relatório individual (família ou interno), PDFs por turma em ZIP, orientações alimentares para eventos. |
| **Administração** | Como entram e saem os dados? | Lista de estudantes com cadastro (um a um ou planilha) e edição, base real e cofre, conferência das planilhas, perfis e auditoria. Só para coordenação. |

O perfil **Apoio / Eventos** vê apenas **Restrições alimentares**.

## Onde ficou cada coisa
| Antes | Agora |
| --- | --- |
| Caderno de orientação, Meu acompanhamento | Início → Próximos passos |
| Ficha 360° (gaveta) | Estudante (página própria, com botão de voltar para a tela de origem) |
| Radar (fila do conselho) | Conselho → Sinalizados sem apoio |
| Radar & Relatórios | Relatórios |
| Kanban / Central de Projetos | Turmas → Projetos IB |
| Gestão V2 | Turmas → Registros detalhados (turma) e ficha → Registros detalhados (estudante) |
| Governança & ETL | Administração → Conferência das planilhas / Perfis e auditoria |
| Opções do cofre local | Botão **Usar base real** / **Desbloquear base real** no topo → Administração → Base de dados e cofre |

## Ajustes encontrados ao testar os campos
- Na demonstração, as datas fictícias passam a acompanhar o dia de hoje; antes, todos os prazos apareciam vencidos.
- Relatórios no celular: as abas esticavam a página (rolagem horizontal). Corrigido para todas as telas.
- Lote por turma: o bloco abria recolhível dentro da própria aba; virou um grupo fixo.
- Busca do relatório individual: avisa quando nada corresponde, mesmo com um estudante já escolhido.
- Na base real, a ficha abre na linha do tempo quando o estudante já tem registros no app (antes abria sempre na planilha de origem).
- Anterior/Próximo na ficha também alimenta “Abertos recentemente”.
- Formulários com erro por campo, foco no primeiro campo inválido e mensagens em português claro (registro, cadastro de estudante, cofre).

## Verificação
- `bun run lint` (TypeScript, ESLint e regras do Firestore): sem erros.
- `bun test src`: 41 testes passando.
- `bun run test:e2e`: 32 cenários passando em Chromium (Início, Turmas, ficha, Conselho, Relatórios, cofre, Administração, registros detalhados, apresentação e celular a 360/390 px). O teste do HTML portátil roda só com `PRESENTATION_ARTIFACT` definido.

## Limites
- O cofre local é por navegador: cada computador guarda a sua cópia, sem sincronização entre pessoas.
- A troca de perfil no menu é simulação de telas, não login.
