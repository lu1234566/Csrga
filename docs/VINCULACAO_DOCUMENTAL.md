# Vinculação documental privada (15/12/2026)

As referências existentes no arquivo de importação podem agora ter transcrições de texto, título, confirmação histórica de leitura e datas explicitamente citadas. Datas de criação/modificação não são datas de atendimento. Datas parciais permanecem sem ano. Texto extraído não é automaticamente promovido à linha do tempo nem liberado para famílias.

## Fluxo local
1. Prepare a base com o pipeline de planilhas. Mantenha inventário, transcrições e lista de IDs fora do checkout.
2. Obtenha o texto de cada documento pela conta institucional autorizada, sem ampliar as permissões dos documentos. O arquivo de leitura JSONL contém um array por linha, com objetos `id`, `status` (read/error), `title` e `paragraphs` (objetos com campo text). O arquivo de IDs é um array dos IDs distintos constantes nas planilhas.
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
