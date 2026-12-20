// Busca sem acentos e sem diferença entre maiúsculas e minúsculas.
export const foldText = (value: string) =>
  (value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim();

export const classLabel = (code: string) => (code === 'SEM_TURMA' ? 'Sem turma' : code);

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
