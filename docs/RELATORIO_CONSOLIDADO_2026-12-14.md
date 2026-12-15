# Mentoria360 | Relatório consolidado de mudanças

**14 de dezembro de 2026, horário de Brasília** · Desde a auditoria do protótipo até a conferência das planilhas

O código da entrega foi consolidado na branch `main`. A versão pública no Vercel é uma **demonstração com dados fictícios**, sem login obrigatório. Os registros reais ficam no cofre local; não fazem parte do código, do build público nem deste relatório.

## O que mudou

| Etapa | Mudança para a equipe | Código |
|---|---|---|
| Auditoria inicial | Corrigiu datas e prazos em São Paulo, tratamento de estudante sem turma, convocação de apoio por disciplina, indicação de alterações não salvas e testes. Gestão V2 passou a alimentar as telas sem duplicar registros. | [5a49685](https://github.com/lu1234566/Csrga/commit/5a49685) |
| Caderno e apresentação | A abertura virou um caderno de orientação: próximo passo por estudante, prazos e histórico. A demonstração percorre Caderno, Ficha 360°, Radar e Conselho. Também há versão offline com exemplos fictícios. | [44e4cbb](https://github.com/lu1234566/Csrga/commit/44e4cbb), [ec28e3f](https://github.com/lu1234566/Csrga/commit/ec28e3f) |
| Relatórios de reunião | PDF por estudante ou ZIP com um PDF por aluno, organizado por turma. Projetos, apoios, histórico por período, encaminhamentos e espaço para a reunião. Pauta de família só inclui narrativas gerais selecionadas após revisão. | [8af2063](https://github.com/lu1234566/Csrga/commit/8af2063) |
| Relatório integral | Anexo das planilhas com valores, comentários e referências vinculados, com indicação de aba e célula. Disponível apenas no cofre em localhost. O importador preserva o estudante sem e-mail e separa itens sem vínculo seguro. | [0dca5bf](https://github.com/lu1234566/Csrga/commit/0dca5bf) |
| Fechamento do conselho | Registra decisão, próxima ação, prazo e responsável uma única vez. Aparece no Caderno, na Ficha 360° e na pauta interna. Concluir tira a tarefa da fila, sem apagar o histórico. | [2fea97f](https://github.com/lu1234566/Csrga/commit/2fea97f) |
| Meu acompanhamento | Mostra todos os encaminhamentos em aberto por responsável, estudante, turma e prazo. Autor do registro não é tratado como responsável pela ação. | [07177bc](https://github.com/lu1234566/Csrga/commit/07177bc) |
| Conferência das planilhas | Resumo imprimível sem nomes, pendências por aba e célula, e registro manual do acesso a cada vínculo. Um teste de abertura vale para a conta usada naquele momento, não para todas as pessoas. | [3b91baf](https://github.com/lu1234566/Csrga/commit/3b91baf) |

## Dados, segurança e limites

- O cofre usa IndexedDB cifrado e exige senha local. Alterações precisam ser salvas, não são sincronizadas e não passam automaticamente para outro computador. PDFs e ZIPs exportados ficam fora do cofre, sem senha.
- A importação mantém vínculos ambíguos à parte, sem os atribuir por suposição. A existência do link não garante acesso; o aplicativo não consulta os documentos automaticamente. Frequência sem sessão registrada não é apresentada como zero.
- O Firebase ficou opcional, com login institucional previsto, regras por papel e vínculo, gravação sem sobrescrever o cadastro do estudante e operações sensíveis auditadas pelo servidor. A demonstração não usa dados reais. Não foram liberados os relatórios familiares e lotes novos no Firebase institucional.
- A publicação não equivale a homologação. OAuth institucional, perfis e vínculos reais, permissões dos documentos no Google, backup/restauração e piloto acompanhado ainda precisam ser validados. Não houve alteração de equipe, acesso, login obrigatório ou políticas do Vercel.

## Verificação e uso

- Verificação do código em `3b91baf`: instalação com lockfile, lint e build; **38 testes Bun, 6 testes Python e 17 cenários Chromium**. O build mantém um aviso não bloqueante de tamanho do JavaScript.
- Na entrega inicial também foram executados **14 cenários de regras do Firestore e 5 da função no emulador**, com identidades fictícias. Isso não valida o login Google da escola.
- Um ensaio privado separado usou as três planilhas oficiais e testou os PDFs integrais e o ZIP. As pendências foram mantidas à parte; não foram resolvidas por suposição. Não foram abertos documentos vinculados. A base, as planilhas e os PDFs reais desse teste não foram publicados.
- [Demonstração guiada no Vercel](https://mentoria-five-tau.vercel.app/?apresentacao=1) · [Relatórios de reunião](RELATORIOS_DE_REUNIAO.md) · [Fechamento do conselho](FECHAMENTO_DO_CONSELHO.md) · [Meu acompanhamento](MEU_ACOMPANHAMENTO.md) · [Conferência das planilhas](CONFERENCIA_DAS_PLANILHAS.md) · [Importação privada](IMPORTACAO_LOCAL.md).
