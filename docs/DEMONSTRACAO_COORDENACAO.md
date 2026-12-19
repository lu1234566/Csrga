# Mentoria360 · Demonstração para a coordenação

A versão de apresentação usa as mesmas telas do Mentoria360, com quatro estudantes fictícios. Não abre o cofre nem conecta ao Firebase. Registros de teste ficam em memória e somem ao reiniciar ou fechar a página.

**Para apresentar sem internet:** baixe `Mentoria360_Demonstracao.html` e abra o arquivo no Chrome ou Edge do computador. Não precisa de login, instalação ou servidor. Se abrir como texto na prévia do mensageiro, baixe o arquivo e abra no navegador. Use **Reiniciar demonstração** antes da reunião.

## Roteiro de 4 minutos

1. **Início (45 s).** “O que precisa de atenção hoje?” Clique em **Prazos vencidos** e mostre o próximo passo de Lia, com responsável e prazo. Mostre a busca **Encontrar estudante**.
2. **Ficha do estudante (60 s).** Na ficha de Lia, consulte a linha do tempo e clique em **Registrar** para anotar uma conversa fictícia. O último contato e o próximo passo se atualizam na hora. **Marcar resolvido** tira o item vencido da lista.
3. **Turma (45 s).** A grade mostra, para cada estudante, há quanto tempo foi a última conversa com mentor, família e college. Filtre por **Sem conversa recente** e registre direto pela linha.
4. **Conselho (60 s).** Em Theo, digite “Matemática” e clique em **Convocar para apoio**. Registre uma decisão com responsável e prazo: ela entra na pauta impressa e vira próximo passo no Início. Se houver tempo, simule um perfil no menu; isso demonstra as telas, não autenticação institucional.

**Pedido para encerrar:** “Podemos escolher uma turma para um piloto acompanhado e nomear quem valida o fluxo, as permissões e o que efetivamente precisa ser registrado?”

## Antes de usar dados reais

O protótipo não é um sistema institucional homologado. A coordenação precisa validar login institucional, acesso por perfil e vínculo, o compartilhamento dos documentos, a guarda e exclusão de dados e o processo de backup e restauração. Não importe ou compartilhe planilhas ou JSON com dados reais durante a apresentação.

## Reproduzir

```bash
bun install --frozen-lockfile
bun run scripts/build_presentation.mjs
```

Saída padrão: `build/apresentacao/Mentoria360_Demonstracao.html`. O comando não sobrescreve um arquivo existente; para gerar outra cópia, passe um caminho novo como argumento. A versão web também pode ser ensaiada localmente com `?apresentacao=1`.
