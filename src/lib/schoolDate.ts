const schoolZone = 'America/Sao_Paulo';

export function getTodayIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: schoolZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function schoolDateOffset(days: number, now = new Date()): string {
  const date = new Date(`${getTodayIso(now)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatSchoolDate(iso: string): string {
  return iso.split('-').reverse().join('/');
}
