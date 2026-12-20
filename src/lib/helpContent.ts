/**
 * Textos de ajuda das telas e do Guia rápido.
 * Linguagem simples, com os mesmos nomes dos botões, para quem usa o site poucas vezes por semana.
 */
export type HelpScreen = 'home' | 'classes' | 'student' | 'council' | 'reports' | 'admin';

export const SCREEN_HELP: Record<HelpScreen, { label: string; where: string; steps: string[] }> = {
  home: {
    label: 'Início',
    where: 'O que está com você hoje: prazos, quem está sem conversa e atalhos para as tarefas comuns.',
    steps: [
      'Confira se o seu nome aparece no topo. Se não aparecer, clique em “Quem está usando?” e escolha.',
      'Comece pelos atalhos de “O que você quer fazer?”.',
      'Em “Meus próximos passos”, clique no nome do estudante para abrir a ficha e em “Concluir” quando terminar. “Assumir” passa para você o que está sem responsável.',
    ],
  },
  classes: {
    label: 'Turmas',
    where: 'A turma inteira numa grade, com a data da última conversa de cada tipo.',
    steps: [
      'Escolha a turma no seletor “Turma”.',
      'Cada coluna mostra a última conversa. Vermelho quer dizer que passou do prazo combinado.',
      'Clique no nome para abrir a ficha ou em “Registrar” para anotar uma conversa sem sair da grade.',
    ],
  },
  student: {
    label: 'Estudante',
    where: 'A ficha completa de um estudante: linha do tempo, projetos, apoios e documentos.',
    steps: [
      'Busque pelo nome, RA ou turma.',
      '“Linha do tempo” mostra tudo o que já foi registrado. “Registrar” anota uma conversa ou reunião.',
      'Antes de uma reunião com a família, use “Relatório PDF”.',
    ],
  },
  council: {
    label: 'Conselho',
    where: 'Preparar e fechar o conselho de classe.',
    steps: [
      'Escolha a turma do conselho.',
      'Veja quem foi sinalizado sem apoio e registre cada decisão com responsável e prazo.',
      'As decisões viram próximos passos no Início de quem ficou responsável. “Imprimir pauta” gera a folha da reunião.',
    ],
  },
  reports: {
    label: 'Relatórios',
    where: 'PDFs para reunião com a família, para a turma inteira e listas para eventos.',
    steps: [
      'Escolha o tipo de relatório nas abas.',
      'Escolha o estudante ou a turma.',
      'Gere o PDF e confira antes de enviar ou imprimir.',
    ],
  },
  admin: {
    label: 'Administração',
    where: 'Equipe, cadastro de estudantes, base de dados e auditoria. Só a coordenação vê esta tela.',
    steps: [
      'Cadastre a equipe uma vez, na aba “Equipe”. Depois cada pessoa escolhe o próprio nome no topo.',
      'Na aba “Estudantes”, cadastre alunos novos, importe a planilha ou clique em “Editar” para corrigir um cadastro.',
      'Na base real, depois de qualquer mudança, clique em “Salvar alterações” no topo.',
      '“Perfis e auditoria” mostra quem fez o quê e quando.',
    ],
  },
};

export const COMMON_TASKS: { title: string; steps: string[]; go?: HelpScreen }[] = [
  { title: 'Registrar uma conversa ou reunião', go: 'home', steps: [
    'No Início, clique em “Registrar conversa ou reunião” (ou em “Registrar” na ficha do estudante).',
    'Escolha o estudante e o tipo de registro e escreva o resumo.',
    'Se ficou algo combinado, preencha o próximo passo, o responsável e o prazo.',
  ] },
  { title: 'Ver o que está comigo', go: 'home', steps: [
    'Confira o seu nome no topo da tela.',
    'O Início mostra “Meu trabalho”: o que está com você e o que está sem responsável nas suas turmas.',
  ] },
  { title: 'Ver quem está sem conversa', go: 'classes', steps: [
    'No Início, clique em “Ver quem está sem conversa”.',
    'A grade abre só com quem passou do prazo. Clique no estudante para registrar.',
  ] },
  { title: 'Preparar reunião com a família', go: 'reports', steps: [
    'Abra Relatórios, aba “Relatório individual”.',
    'Escolha o estudante e gere o PDF.',
  ] },
  { title: 'Fechar o conselho de classe', go: 'council', steps: [
    'Abra Conselho e escolha a turma.',
    'Registre cada decisão com responsável e prazo.',
    'Clique em “Imprimir pauta”.',
  ] },
  { title: 'Cadastrar ou corrigir um estudante', go: 'admin', steps: [
    'Abra Administração, aba “Estudantes”.',
    'Para um aluno novo, clique em “Cadastrar estudante” (ou em “Importar planilha” para vários). Só nome, turma e ano letivo são obrigatórios.',
    'Para corrigir nome, turma ou situação, clique em “Editar” na lista ou em “Editar cadastro” na ficha. Quem saiu da escola fica como “Transferido”, e o histórico continua guardado.',
  ] },
  { title: 'Guardar o trabalho na base real', steps: [
    'Depois de registrar, clique em “Salvar alterações” no topo.',
    'Ao terminar, clique em “Bloquear base”.',
  ] },
];
