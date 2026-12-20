# Relatórios individuais de reunião

Na ficha do estudante, clique em **Relatório PDF**, ou entre em **Relatórios → Relatório individual** e escolha o estudante. O lote por turma fica em **Relatórios → PDFs por turma (ZIP)**. A prévia e os PDFs usam as mesmas seções. É possível delimitar o histórico por datas; as pendências abertas elegíveis continuam no relatório independentemente de quando foram registradas. Projetos, apoios, prazos e situação são os dados cadastrados no aplicativo, não deduções feitas a partir de texto livre.

- **Família:** panorama, projetos e apoios, campo para decisões e retorno; registros gerais da linha do tempo só entram quando revisados e selecionados individualmente. O ZIP para famílias não leva narrativas selecionadas individualmente.
- **Uso interno da coordenação:** inclui identificação escolar, estado de acompanhamento no conselho, histórico pedagógico e encaminhamentos com data, situação e autor quando cadastrado. Autor de um registro não significa responsável pela ação. Espaço para anotar responsáveis, decisões e retorno. Frequência não confirmada por sessões não é apresentada como zero.
- **Fora dos PDFs:** ocorrências, registros restritos, PEI, dados de saúde, documentos vinculados, dados brutos das planilhas e contatos desnecessários. A ausência de um item no PDF não indica ausência no prontuário. A revisão do destinatário e do texto é necessária.
- **Um PDF ou uma pasta:** **Baixar PDF individual** ou, na coordenação, **Exportar uma turma ou escolher estudantes → Baixar pasta (ZIP)**. O lote de turma considera matrículas ativas; na seleção manual é possível incluir transferidos expressamente. Ao descompactar, há uma pasta por turma com um PDF por estudante. Nenhum arquivo é enviado por e-mail.
- **Limites:** modo demonstração, cofre privado local, convite e base compartilhada. Exports são gerados no aparelho, e PDFs e ZIP baixados ficam fora do cofre, sem criptografia. Confira o destinatário antes de compartilhar. O relatório não cria uma avaliação, não atribui um responsável automaticamente e não substitui o registro oficial.

## Relatório integral das planilhas

Para conferência interna na coordenação, gere uma base nova a partir das três planilhas. `python scripts/prepare_private_check.py ARQ1.xlsx ARQ2.xlsx ARQ3.xlsx --output CAMINHO_PRIVADO/BaseConferencia.json` mantém as pendências separadas; não significa que foram resolvidas. Para uma base homologada, faça o fluxo com revisão humana de [Importação local](IMPORTACAO_LOCAL.md). Mantenha os arquivos de origem e a saída fora do Git e de pastas públicas.

Abra a base num cofre local acessado por **localhost** e escolha **Coordenação · integral com as planilhas**. O anexo leva os valores, comentários e referências elegíveis vinculados ao estudante, com aba e célula; inclui campos sensíveis da planilha, por isso exige confirmação adicional e não está disponível no site hospedado. O conteúdo dos documentos vinculados não é baixado. Registros sem vínculo confiável ficam separados para revisão. A exportação é gerada no dispositivo e o arquivo entregue pelo navegador fica fora do cofre, sem senha e para guarda restrita.

### Revisar documentos antigos

Na ficha, abra **Documentos**, expanda o texto de origem e revise apenas relatos de mentoria, reunião familiar ou College Meeting. Confirme a identidade e a data real do relato, escreva uma síntese pedagógica e selecione **Registrar resumo interno**. A síntese passa à linha do tempo com vínculo à origem; no cofre local, use **Salvar alterações**. Modelos vazios, documentos retidos, PEI e ocorrências ficam fora desse fluxo. O texto bruto não é copiado para o relatório interno nem para a pauta de família. O resumo interno também não entra na pauta familiar.

O relatório interno lista separadamente campos explícitos de projetos da planilha, inclusive Extended Essay, quando existem para o estudante. Isso não cria um projeto ativo e não infere status nem prazo. RA e mentor ausentes continuam não informados. Reprocesse leituras originais quando houver separadores de linha em HTML; não tente adivinhar palavras já unidas no texto arquivado.
