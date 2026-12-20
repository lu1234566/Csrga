# Área por pessoa (19/12/2026)

Objetivo: cada membro da coordenação abre o site e vê primeiro o próprio trabalho, sem se perder entre as telas.

## O que mudou

- **Equipe** (Administração › Equipe): nome como aparece para a equipe, função e turmas que a pessoa acompanha (sem turmas marcadas = todas). Editar, desativar e reativar; não há exclusão, para que registros antigos continuem com o nome de quem fez. Validação: nome com 3 a 100 caracteres, sem começar por `=`, `+`, `@` ou `-`, e sem nome repetido (ignora maiúsculas, acentos e espaços extras).
- **Quem está usando?** (topo da tela): escolha da pessoa neste computador. Ao abrir uma base real com equipe e sem escolha salva, a pergunta aparece sozinha. **Não me identificar** limpa a escolha. Quem tem só uma turma já cai nela em Turmas e Conselho.
- **Início**:
  - **Meu trabalho** mostra os próximos passos da pessoa, mais os que estão sem responsável nas turmas dela. Os indicadores, **Suas turmas** e **Precisam de conversa** seguem o mesmo recorte.
  - **Toda a coordenação** volta à visão geral.
  - **Assumir** passa um próximo passo sem responsável para a pessoa identificada e fica registrado na auditoria como `ENCAMINHAMENTO_ASSUMIDO`.
  - A contagem de vencidos no menu lateral segue o recorte escolhido.
- **O que você quer fazer?**: atalhos no Início para Registrar conversa ou reunião, Ver quem está sem conversa, Preparar reunião com família e Preparar o conselho.
- **Responsável escolhido da lista**: no registro (ficha e registro rápido) e na decisão do conselho, o responsável vem da lista da equipe. **Outra pessoa (fora da equipe)…** abre um campo livre. Sem equipe cadastrada, o campo continua livre. Com a pessoa identificada, o responsável sugerido é ela. Na base real sem pessoa identificada, nenhum responsável é presumido.
- **Autor dos registros**: com a pessoa identificada, o nome dela é o autor dos registros e aparece na auditoria. Antes, a base real gravava "Sessão local (sem autenticação)".
- **Ajuda**: **Como usar esta tela** em cada tela e **Guia rápido** no menu lateral. O mesmo conteúdo está, para imprimir, em [GUIA_RAPIDO_COORDENACAO.md](GUIA_RAPIDO_COORDENACAO.md).

## Onde ficam os dados

- A equipe faz parte da base (`dataset.team`). No cofre local ela é cifrada junto com o resto e só é gravada com **Salvar alterações**. O arquivo de importação pode trazer `team` já preenchido. A importação recusa ids inválidos ou repetidos, turmas desconhecidas e campos fora do formato.
- O navegador guarda **apenas o identificador** da pessoa escolhida (`localStorage`, chave `mentoria360:quem-usa:<modo>`). O nome nunca sai da base. No modo apresentação nada é guardado.
- A escolha da pessoa **não é login**. Ela organiza a tela e assina os registros, mas não restringe o acesso: quem abre a base vê o que a coordenação vê. Na [base compartilhada](BASE_COMPARTILHADA.md) a pessoa é identificada pelo login Google: o site usa o cadastro da Equipe com o mesmo e-mail, sem perguntar.

## Decisão pendente da escola: uso por várias pessoas

O cofre local fica **num navegador só**. Cada computador tem a própria cópia, e as cópias não se sincronizam. Para a coordenação inteira trabalhar na mesma base, há três caminhos:

1. **Um computador de referência** com a base real, onde cada pessoa escolhe o próprio nome ao usar. É simples e funciona hoje, mas o uso é sequencial.
2. **Convite cifrado** ([CONVITE_CIFRADO.md](CONVITE_CIFRADO.md)): todos consultam a mesma fotografia da base, cada um no seu aparelho. Edições valem só na sessão. Serve para consulta e reuniões, não para registrar o dia a dia.
3. **Base compartilhada** ([BASE_COMPARTILHADA.md](BASE_COMPARTILHADA.md)): cada pessoa entra com a conta Google da escola e os registros vão para o Firestore da escola, com salvamento automático. É o único caminho com registros compartilhados em tempo real e acesso individual. Depende de aprovação e de configuração pela escola.

Até essa decisão, o recomendado é o caminho 1, com **Salvar alterações** e **Bloquear base** ao fim de cada uso.

## Testes

- Unitários: `src/lib/team.test.ts` (validação, resumo de turmas, "Meu trabalho" e importação com equipe).
- Navegador: `e2e/team.browser.ts` cobre:
  - escolha da pessoa, Meu trabalho, Assumir, turma inicial e memória da escolha;
  - responsável sugerido;
  - cadastro com validação, edição, desativação e auditoria;
  - Guia rápido e ajuda por tela;
  - celular;
  - equipe salva no cofre e pergunta ao abrir;
  - equipe inválida recusada.
