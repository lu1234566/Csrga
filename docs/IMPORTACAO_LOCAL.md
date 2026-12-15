# Importação local privada
1. Faça pull de main. Na interface, clique Importar base real (JSON).
2. Selecione o arquivo Mentoria360_base_privada_2026.json disponibilizado separadamente. Nunca envie o arquivo ao GitHub, ao prompt do AI Studio ou a serviços externos.
3. A base substitui integralmente os dados fictícios nesta sessão. A ficha Origem mostra os valores da planilha; a aba Docs Legados apresenta vínculos preliminares. Não foram lidos os documentos internos nem validadas permissões.
4. Linhas sem nome e links divergentes ficam retidos para conferência, sem atribuição automática. Turmas ausentes são SEM_TURMA. RA ausente não é inventado.
5. A base é aberta em memória e persistida somente cifrada, no cofre da mesma origem; não há sincronização com Firebase nem autenticação institucional no modo local. Não use em sessão compartilhada, projetada ou pública; encerre a sessão local após a conferência. Não significa homologação de segurança.
6. Datas de reuniões, frequência, status de projetos, níveis de risco e diagnósticos não são inferidos de texto livre. Os textos originais continuam disponíveis.

## Preparar um arquivo novo, fora do checkout

Execute em uma máquina autorizada, usando uma pasta privada fora de qualquer checkout Git para **as planilhas, o inventário, a revisão e a base final**. Não cole nenhum desses arquivos em ferramentas de chat. O inventário e a resolução também podem conter dados pessoais. Em Windows, proteja a pasta com permissões locais adequadas. Exemplo (ajuste os caminhos):

```sh
python scripts/audit_import.py /privado/TurmaA.xlsx /privado/TurmaB.xlsx --output /privado/inventario.json
python scripts/build_private_base.py /privado/inventario.json /privado/revisao.json --output /privado/Mentoria360_base_privada_2026.json
python -m unittest discover -s scripts -v
```

O auditor usa rótulos normalizados e compara o nome na coluna A com nomes já presentes nos arquivos. Isso detecta associações cruzadas entre estudantes conhecidos, não comprova identidade ou propriedade de documentos. Também sinaliza aliases de taxonomia, valores impróprios em colunas de data/prazo e fórmulas; não consulta a rede nem tenta corrigir datas por inferência.

O arquivo privado de revisão deve ter `inventory_sha256` (SHA-256 do arquivo exato do inventário) e uma lista `decisions`: um objeto para cada pendência contendo `source`, `sheet`, `cell`, `kind`, `action` e `reason`. Copie as quatro primeiras chaves da pendência correspondente. Use `confirm` para confirmar o dado bruto ou `quarantine` para manter o campo somente nos recursos de origem não associados. Forneça justificativa e não use dados pessoais no texto livre. Hash desatualizado, chaves ausentes, desconhecidas ou repetidas bloqueiam a saída. Um vínculo cruzado de documento **sempre** vai para conferência, mesmo quando a pendência tem registro de revisão `confirm`. Para corrigir nomes, turmas, endereços ou vínculos na origem, gere novo inventário, nova revisão e novo arquivo de saída; não reatribua automaticamente um link.

O conversor gera o formato `mentoria360-local-v2`. Datas de atividade, diagnósticos, frequência e status de projetos não são inferidos; verifique etapa, turma e matrícula antes do uso institucional. Os totais da saída contam registros associados, não concedem nem comprovam acesso a documentos. A saída não sobrescreve arquivos anteriores.
