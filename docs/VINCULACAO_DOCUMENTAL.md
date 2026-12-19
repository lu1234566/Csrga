# Vinculação documental privada (15/12/2026)

As referências existentes no arquivo de importação podem agora ter transcrições de texto, título, confirmação histórica de leitura e datas explicitamente citadas. Datas de criação/modificação não são datas de atendimento. Datas parciais permanecem sem ano. Texto extraído não é automaticamente promovido à linha do tempo nem liberado para famílias.

## Fluxo local
1. Prepare a base com o pipeline de planilhas. Mantenha inventário, transcrições e lista de IDs fora do checkout.
2. Obtenha o texto de cada documento pela conta institucional autorizada, sem ampliar as permissões dos documentos. O arquivo de leitura JSONL contém um array por linha, com objetos `id`, `status` (read/error), `title` e `paragraphs` (objetos com campo text). O arquivo de IDs é um array dos IDs distintos constantes nas planilhas.
   - Se a leitura vier em markdown (como o leitor do Google Drive devolve), salve cada documento em `PASTA/<id>.json` com `id`, `status`, `title` e `content` e gere o JSONL com `python scripts/drive_markdown_to_readings.py PASTA IDS.json --output LEITURAS.jsonl`. O script reconhece os cinco modelos de tabela (Conversas com Mentor, College Meetings, CAS, Ocorrências e Reuniões com a Família), transforma cada linha preenchida em um registro legível (`data — registro`, seguido das demais colunas), descarta linhas vazias e devolve zero parágrafos para modelos vazios. Documentos fora dos modelos (relatórios, fichas) são mantidos linha a linha. Um ID sem arquivo vira `error` ("não lido").
3. Gere **novos** arquivos usando `python scripts/link_private_documents.py BASE.json LEITURAS.jsonl IDS.json --checked-at AAAA-MM-DD --output BASE_NOVA.json --isolation REVISAO.json`. Use caminhos privados fora do Git. A segunda saída contém os documentos sem atribuição segura e deve ser protegida separadamente.
4. Abra a versão local atualizada (localhost) e importe a nova base no cofre. Preserve qualquer cofre existente antes de importar outro.
5. Abra a ficha do estudante → Documentos. O texto bruto recebe indicação de associação e datas citadas. Para exportação, use relatório integral da coordenação em localhost. O relatório familiar continua exigindo revisão e seleção de registros pedagógicos; raw Docs não são inclusos.

## Segurança e limites
- Não se altera o Google Drive, não se torna documento público e não se publica nenhum dado escolar. As transcrições são texto; imagens, comentários externos, histórico de revisão e anexos não foram importados.
- A avaliação de título é uma checagem preliminar; se outro nome completo é localizado, o conteúdo vai para revisão. A associação pela planilha não confirma titularidade. Documentos de linhas isoladas não recebem estudante automaticamente.
- O importador rejeita transcrição vinculada a documento ou estudante diferente, duplicação e texto em status retido. O conteúdo bruto só é exibido na coordenação local; a simulação de perfis não é autorização institucional real.
- Datas citadas são entradas textuais candidatas, não a data confirmada de ocorrência nem prazo calculado.
- O arquivo importável é texto sem senha até ser salvo no cofre cifrado. Guarde em local autorizado; PDFs baixados também ficam fora do cofre.
- A leitura é uma fotografia do conteúdo em 15/12/2026, não sincronização contínua, nem prova de acesso futuro.
- A publicação mantém modo demonstração. Não há homologação institucional.

## Verificação executada
- bun install --frozen-lockfile e bun run lint: OK.
- bun run build: OK (aviso de bundle grande).
- bun test: 41 aprovados; Python: 7 aprovados.
- Playwright Chromium: 22 aprovados após corrigir a espera do carregamento assíncrono no novo teste. Dados fictícios, incluindo leitura e exportação integral restrita, sem conteúdo bruto no relatório de família.

## Leitura e importação de 15/12/2026
Todos os 426 documentos distintos foram lidos com a conta autorizada. Houve limitação temporária de consultas (429); a alternativa de leitura textual do Drive e uma nova leitura do documento remanescente completaram a coleta. 419 transcrições ficaram vinculadas aos 93 cadastros: 418 nomes completos encontrados nos títulos, 1 vínculo pela linha da planilha ainda necessita conferência. Sete documentos foram mantidos em arquivo privado de revisão, sem atribuição automática. 120 transcrições vinculadas apresentam texto além dos rótulos de formulário conhecidos; 115 contêm referências a datas segundo a heurística. Não equivalem a número de atendimentos. Arquivo novo aceito pelo importador, sem alterar a base anterior. A contagem não representa revisão humana dos conteúdos.

## Leitura e importação de 19/12/2026
Nova leitura, somente leitura, dos 426 documentos distintos pela conta autorizada (0 erros), convertida com `drive_markdown_to_readings.py` e vinculada à base atual das planilhas (política `separated-v1`).
- 420 documentos vinculados aos 93 cadastros: 418 com o nome completo no título e 2 vinculados pela linha da planilha (precisam de conferência na ficha). Nenhum conflito de nome.
- 6 documentos ficaram no arquivo privado de revisão: vêm das 2 linhas das planilhas que a conferência deixou sem estudante atribuído. Não recebem estudante automaticamente.
- 121 documentos vinculados têm registros além dos rótulos do modelo; 299 são modelos ainda vazios. 116 citam datas. 82 dos 93 estudantes têm ao menos um documento com registro. As contagens não equivalem a número de atendimentos nem a revisão humana.
- A base gerada passou pelo importador do próprio app (`readPrivateBase`): 420 vínculos, cada um com sua leitura. Arquivos gerados fora do Git, com permissão 0600.
