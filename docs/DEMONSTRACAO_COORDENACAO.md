# Mentoria360 · Demonstração para a coordenação

A versão de apresentação usa as mesmas telas do Mentoria360, com quatro estudantes fictícios. Não abre o cofre nem conecta ao Firebase. Registros de teste ficam em memória e somem ao reiniciar ou fechar a página.

**Para apresentar sem internet:** baixe `Mentoria360_Demonstracao.html` e abra o arquivo no Chrome ou Edge do computador. Não precisa de login, instalação ou servidor. Se abrir como texto na prévia do mensageiro, baixe o arquivo e abra no navegador. Use **Reiniciar demonstração** antes da reunião.

## Roteiro de 4 minutos

1. **Caderno (45 s).** “O que precisa de acompanhamento hoje?” Mostre a diferença entre prazo vencido, prazo para hoje e prazo futuro. Lia tem uma próxima ação clara: revisar o plano do Projeto Pessoal.
2. **Ficha 360° (60 s).** Abra Lia e consulte a linha do tempo. Mostre como a combinação anterior explica a tarefa de hoje. Se quiser, registre uma devolutiva fictícia.
3. **Radar (60 s).** Em Theo, digite “Matemática” e clique em **Convocar para apoio**. Confira que ele sai da fila de estudantes sem apoio. Marque o encaminhamento de Lia como resolvido para mostrar a atualização da fila.
4. **Conselho (45 s).** Abra a prévia da turma 2MIN1. Mostre a saída para impressão, identificada como dados fictícios. Se houver tempo, simule um perfil no menu; isso demonstra as telas, não autenticação institucional.

**Pedido para encerrar:** “Podemos escolher uma turma para um piloto acompanhado e nomear quem valida o fluxo, as permissões e o que efetivamente precisa ser registrado?”

## Antes de usar dados reais

O protótipo não é um sistema institucional homologado. A coordenação precisa validar login institucional, acesso por perfil e vínculo, o compartilhamento dos documentos, a guarda e exclusão de dados e o processo de backup e restauração. Não importe ou compartilhe planilhas ou JSON com dados reais durante a apresentação.

## Reproduzir

```bash
bun install --frozen-lockfile
bun run scripts/build_presentation.mjs
```

Saída padrão: `build/apresentacao/Mentoria360_Demonstracao.html`. O comando não sobrescreve um arquivo existente; para gerar outra cópia, passe um caminho novo como argumento. A versão web também pode ser ensaiada localmente com `?apresentacao=1`.
