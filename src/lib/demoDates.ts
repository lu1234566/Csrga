import type { HubDataset } from '../types/pedagogical';

/** Data em que o conjunto fictício de 2026 foi "fotografado". */
export const DEMO_ANCHOR = '2026-05-20';
const ISO = /^(\d{4}-\d{2}-\d{2})(.*)$/s;
const DAY = 86_400_000;

function shiftIso(value: string, days: number) {
  const match = ISO.exec(value);
  if (!match) return value;
  const time = Date.parse(match[1] + 'T12:00:00Z');
  if (!Number.isFinite(time)) return value;
  return new Date(time + days * DAY).toISOString().slice(0, 10) + match[2];
}
function shift<T>(value: T, days: number): T {
  if (typeof value === 'string') return shiftIso(value, days) as T;
  if (Array.isArray(value)) return value.map(item => shift(item, days)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shift(item, days)])) as T;
  }
  return value;
}

/**
 * Move todas as datas da demonstração para que a distância até "hoje" seja a mesma do dia da fotografia.
 * Assim a demonstração não envelhece: prazos e últimos contatos continuam plausíveis em qualquer data.
 */
export function rebaseDemoDates(dataset: HubDataset, today: string, anchor = DEMO_ANCHOR): HubDataset {
  const days = Math.round((Date.parse(today + 'T12:00:00Z') - Date.parse(anchor + 'T12:00:00Z')) / DAY);
  if (!Number.isFinite(days) || days === 0) return dataset;
  return shift(dataset, days);
}
