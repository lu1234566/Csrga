# Cadastro de estudantes

Só a coordenação cadastra, edita ou exclui estudantes. Os demais perfis não veem esses botões.

## Onde fica

| Tarefa | Caminho |
|---|---|
| Ver todos os estudantes, buscar e filtrar | **Administração › Estudantes**: lista com busca por nome, e-mail ou RA, filtro de turma e de situação (ativos ou transferidos). |
| Cadastrar um aluno novo | **Cadastrar estudante** na lista da Administração, na tela **Turmas** (já com a turma escolhida) ou na tela **Estudante**, quando a busca não encontra ninguém (**cadastre aqui**). |
| Cadastrar vários de uma vez | **Importar planilha** na lista da Administração. |
| Corrigir um cadastro | **Editar** na lista da Administração ou **Editar cadastro** na ficha do estudante. |

Cadastro e edição abrem numa janela. Depois de cadastrar um aluno, **Abrir ficha** leva direto à ficha nova.

## Campos

- **Obrigatórios:** nome completo, turma e ano letivo (2024 a 2035).
- **Etapa:** preenchida pela turma (1MIN1 é MYP; 2MIN1, 2MIN2 e 3MIN1 são DP). Em "Sem turma", escolha MYP ou DP.
- **Situação:** ativo por padrão. **Transferido** tira o estudante das listas de acompanhamento sem apagar o histórico.
- **E-mail institucional:** opcional, mas recomendado. Não pode repetir o de outro estudante.
- **RA:** opcional. As planilhas da escola não trazem RA, então ele não é exigido. Se for informado, precisa ter de 4 a 24 letras, números ou hífens e não pode repetir.
- **Interesses, clubs e olimpíadas:** opcionais, separados por `|`, até 10 itens por campo e 200 caracteres por item.

## Duplicidade

Um cadastro é barrado quando repete o RA ou o e-mail de outro estudante, ou quando já existe alguém com o mesmo nome na mesma turma e no mesmo ano. Na planilha, qualquer linha com problema bloqueia o lote inteiro; a prévia mostra o problema de cada linha. Homônimos em turmas ou anos diferentes não são barrados: confira antes de cadastrar.

## Edição

- Corrige nome, e-mail, RA, turma, ano, etapa, situação, interesses, clubs e olimpíadas. Alertas, PEI e resumo do conselho continuam como estavam.
- **Mudança de turma:** projetos, apoios, alertas e documentos acompanham o estudante. Os registros da linha do tempo mantêm a turma em que foram feitos.
- Cada edição entra na auditoria com os campos alterados (**Administração › Perfis e auditoria**).

## Exclusão

**Excluir cadastro** aparece só para quem não tem nenhum histórico: nenhum registro, projeto, apoio, alerta, documento, linha das planilhas originais ou registro detalhado. Serve para desfazer um cadastro feito por engano e pede confirmação. Para quem já tem histórico, use a situação **Transferido**.

## Planilha

- Formatos: Excel (.xlsx, aba Estudantes) ou CSV UTF-8 com separador `;` ou `,`, até 500 alunos e 2 MB por arquivo.
- O modelo vazio fica em **Importar planilha › Baixar modelo Excel**. Não mude os cabeçalhos; a coluna RA pode ficar em branco.
- A importação rejeita fórmulas e erros de célula e limita o tamanho descompactado do arquivo.

## Onde as mudanças ficam guardadas

- **Base real no cofre:** use **Salvar alterações** no topo depois de cadastrar, editar ou excluir.
- **Sessão por convite:** as mudanças valem só enquanto a sessão estiver aberta.
- **Demonstração:** use só dados fictícios.
- **Base compartilhada (Google):** cadastro e edição são salvos automaticamente no Firestore da escola e aparecem para toda a coordenação. A checagem de duplicidade usa a base carregada na tela; duas pessoas cadastrando o mesmo estudante no mesmo instante podem gerar duplicata, que se resolve excluindo uma delas.

## Verificação

- Testes de unidade (`src/lib/studentRegistration.test.ts`): RA opcional, duplicidade, edição que preserva os demais dados, mudança de turma, exclusão permitida só sem histórico, itens longos e validação do cofre.
- Testes no navegador (`e2e/admin.browser.ts`): cadastro com erros por campo, planilha com e sem RA, cadastro pela Turma e pela busca, edição pela lista e pela ficha, exclusão de cadastro feito por engano, perfis sem acesso e persistência no cofre depois de salvar e desbloquear.
- O modelo Excel foi conferido no navegador: vazio, ele avisa que não há linhas; preenchido, as linhas com e sem RA aparecem prontas para cadastrar e os zeros iniciais do RA são mantidos.
