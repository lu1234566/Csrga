/**
 * Base compartilhada da coordenação: como o conteúdo do app vira documentos do Firestore e volta.
 * Funções puras, sem Firebase, para testar sem rede.
 *
 * - Cada estudante, registro, plano, pessoa da equipe e registro detalhado é um documento próprio:
 *   duas pessoas editando estudantes diferentes não se atrapalham.
 * - Conteúdo importado das planilhas que quase não muda (vínculos, textos dos Docs, linhas de origem)
 *   fica agrupado em poucos documentos ("pacotes"), para cada abertura ler pouco do banco.
 * - A auditoria só recebe acréscimos e o app carrega as entradas mais recentes.
 */
import type { AuditLog, HubDataset } from '../types/pedagogical';
import type { WorkspaceEntry } from '../components/WorkspaceV2';

export type SharedState = { dataset: HubDataset; entries: WorkspaceEntry[] };
export type DocData = Record<string, unknown>;
/** Mudança vinda do banco: dados sem os campos de controle, ou null quando o documento sumiu. */
export type RemoteChange = { path: string; data: DocData | null };

type ItemKey = 'students' | 'classes' | 'milestones' | 'supportPlans' | 'timelineRecords' | 'alerts' | 'team' | 'auditLogs';
type PackKey = 'legacyLinks' | 'documentSnapshots' | 'sourceRows' | 'sourceResources' | 'etlAnomalies';
type ItemSpec = { collection: string; order: 'asc' | 'desc'; appendOnly?: boolean };

export const ITEM_SPECS: Record<ItemKey, ItemSpec> = {
  students: { collection: 'students', order: 'asc' },
  classes: { collection: 'classes', order: 'asc' },
  milestones: { collection: 'academic_milestones', order: 'asc' },
  supportPlans: { collection: 'support_plans', order: 'asc' },
  // Registros novos entram no começo da lista; a ordem volta igual ao recarregar.
  timelineRecords: { collection: 'timeline_records', order: 'desc' },
  alerts: { collection: 'care_alerts', order: 'asc' },
  team: { collection: 'team_members', order: 'asc' },
  auditLogs: { collection: 'audit_logs', order: 'desc', appendOnly: true },
};
export const ENTRIES_COLLECTION = 'workspace_entries';
export const PEI_COLLECTION = 'pei_records';
export const PACK_COLLECTION = 'packs';
export const META_PATH = 'meta/dataset';
export const AUDIT_COLLECTION = ITEM_SPECS.auditLogs.collection;
export const PACK_KEYS: PackKey[] = ['legacyLinks', 'documentSnapshots', 'sourceRows', 'sourceResources', 'etlAnomalies'];
const ITEM_KEYS = Object.keys(ITEM_SPECS) as ItemKey[];
const ORDER: Record<string, 'asc' | 'desc'> = {
  ...Object.fromEntries(ITEM_KEYS.map(key => [ITEM_SPECS[key].collection, ITEM_SPECS[key].order])),
  [ENTRIES_COLLECTION]: 'asc', [PEI_COLLECTION]: 'asc',
};
/** Coleções que o app lê; a auditoria é lida com limite. */
export const LISTENED_COLLECTIONS = [...ITEM_KEYS.filter(k => k !== 'auditLogs').map(k => ITEM_SPECS[k].collection), ENTRIES_COLLECTION, PEI_COLLECTION, PACK_COLLECTION, 'meta'];
export const AUDIT_WINDOW = 200;
export const SHARED_FORMAT = 'mentoria360-shared-v1';
/** Campos de controle gravados junto com cada documento (ordem e autor da última gravação). */
export const META_FIELDS = ['_at', '_by'] as const;

const PACK_MAX_ITEMS = 250;
const PACK_MAX_CHARS = 600_000;

// ── JSON canônico: mesma string para o mesmo conteúdo, qualquer que seja a ordem das chaves ──
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(v => v === undefined ? null : sortKeys(v));
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const v = (value as Record<string, unknown>)[key];
      if (v !== undefined) out[key] = sortKeys(v);
    }
    return out;
  }
  return value;
}
const cache = new WeakMap<object, string>();
/** Itens não mudam de lugar na memória quando não são editados; a string fica guardada por objeto. */
export function canonical(value: unknown): string {
  if (value && typeof value === 'object') {
    const hit = cache.get(value);
    if (hit !== undefined) return hit;
    const json = JSON.stringify(sortKeys(value));
    cache.set(value, json);
    return json;
  }
  return JSON.stringify(value === undefined ? null : value);
}
export function stripMeta(data: DocData): DocData {
  const out: DocData = {};
  for (const [key, value] of Object.entries(data)) if (!(META_FIELDS as readonly string[]).includes(key)) out[key] = value;
  return out;
}

// ── Identificadores de documento ──
const SAFE_ID = /^[A-Za-z0-9_-]{1,700}$/;
function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromBase64Url(text: string) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
}
/** O id do app vira id de documento; ids com caracteres fora do padrão são codificados (prefixo ~). */
export function encodeId(id: string): string {
  return SAFE_ID.test(id) && !id.startsWith('__') ? id : '~' + toBase64Url(id);
}
export function decodeId(docId: string): string {
  return docId.startsWith('~') ? fromBase64Url(docId.slice(1)) : docId;
}
export const collectionOf = (path: string) => path.slice(0, path.indexOf('/'));
const docIdOf = (path: string) => path.slice(path.indexOf('/') + 1);
const itemPath = (collection: string, id: string) => `${collection}/${encodeId(id)}`;
export const packPath = (key: PackKey, k: number) => `${PACK_COLLECTION}/${key}-${k}`;
export const isAppendOnly = (path: string) => collectionOf(path) === AUDIT_COLLECTION;

// ── Conteúdo do app → documentos ──
function chunk(items: unknown[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let size = 0;
  for (const item of items) {
    const json = canonical(item);
    if (current.length && (current.length >= PACK_MAX_ITEMS || size + json.length > PACK_MAX_CHARS)) { chunks.push(current); current = []; size = 0; }
    current.push(json); size += json.length + 1;
  }
  if (current.length) chunks.push(current);
  return chunks;
}
/** Mesmo formato de canonical({ items, k, name }), montado com as strings já guardadas de cada item. */
const packJson = (jsons: string[], k: number, key: PackKey) => `{"items":[${jsons.join(',')}],"k":${k},"name":${JSON.stringify(key)}}`;

/** Todos os documentos que representam o estado, por caminho, com o JSON canônico de cada um. */
export function toDocs(state: SharedState): Map<string, string> {
  const docs = new Map<string, string>();
  const { dataset, entries } = state;
  for (const key of ITEM_KEYS) {
    for (const item of (dataset[key] ?? []) as { id?: unknown }[]) {
      if (item && typeof item.id === 'string' && item.id) docs.set(itemPath(ITEM_SPECS[key].collection, item.id), canonical(item));
    }
  }
  for (const entry of entries) if (entry && typeof entry.id === 'string' && entry.id) docs.set(itemPath(ENTRIES_COLLECTION, entry.id), canonical(entry));
  for (const [studentId, pei] of Object.entries(dataset.peiRecords ?? {})) if (pei) docs.set(itemPath(PEI_COLLECTION, studentId), canonical(pei));
  for (const key of PACK_KEYS) chunk((dataset[key] ?? []) as unknown[]).forEach((jsons, k) => docs.set(packPath(key, k), packJson(jsons, k, key)));
  docs.set(META_PATH, canonical({ format: SHARED_FORMAT, sourceMode: dataset.sourceMode ?? null, sourceInfo: dataset.sourceInfo ?? null }));
  return docs;
}

// ── Documentos → conteúdo do app ──
const atOrder = (order: 'asc' | 'desc') => (a: { at: number; path: string }, b: { at: number; path: string }) =>
  (order === 'asc' ? a.at - b.at : b.at - a.at) || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const atValue = (data: DocData) => typeof data._at === 'number' && Number.isFinite(data._at) ? data._at : 0;

export function emptyDataset(): HubDataset {
  return { sourceMode: 'local', classes: [], students: [], milestones: [], supportPlans: [], peiRecords: {}, timelineRecords: [], alerts: [],
    legacyLinks: [], auditLogs: [], etlAnomalies: [], team: [], documentSnapshots: [], sourceRows: [], sourceResources: [] };
}

/** Monta o conteúdo do app a partir dos documentos lidos do banco (com os campos de controle). */
export function fromDocs(docs: Map<string, DocData>): SharedState {
  const dataset = emptyDataset();
  const groups = new Map<string, { at: number; path: string; data: DocData }[]>();
  for (const [path, data] of docs) {
    const collection = collectionOf(path);
    if (!groups.has(collection)) groups.set(collection, []);
    groups.get(collection)!.push({ at: atValue(data), path, data });
  }
  const items = (collection: string) => (groups.get(collection) ?? []).sort(atOrder(ORDER[collection] ?? 'asc')).map(row => stripMeta(row.data));
  const target = dataset as unknown as Record<string, unknown>;
  for (const key of ITEM_KEYS) target[key] = items(ITEM_SPECS[key].collection);
  const entries = items(ENTRIES_COLLECTION) as unknown as WorkspaceEntry[];
  for (const row of groups.get(PEI_COLLECTION) ?? []) dataset.peiRecords[decodeId(docIdOf(row.path))] = stripMeta(row.data) as unknown as HubDataset['peiRecords'][string];
  for (const key of PACK_KEYS) target[key] = packItems(docs, key);
  const meta = docs.get(META_PATH);
  if (meta) {
    if (meta.sourceMode === 'local') dataset.sourceMode = 'local'; else delete dataset.sourceMode;
    if (meta.sourceInfo && typeof meta.sourceInfo === 'object') dataset.sourceInfo = meta.sourceInfo as HubDataset['sourceInfo'];
  }
  return { dataset, entries };
}
export function packItems(docs: Map<string, DocData>, key: PackKey): unknown[] {
  const parts: { k: number; items: unknown[] }[] = [];
  for (const [path, data] of docs) {
    if (collectionOf(path) !== PACK_COLLECTION || data.name !== key || !Array.isArray(data.items)) continue;
    parts.push({ k: typeof data.k === 'number' ? data.k : 0, items: data.items });
  }
  return parts.sort((a, b) => a.k - b.k).flatMap(p => p.items);
}

// ── Mudanças de outras pessoas → conteúdo aberto na tela ──
export type ApplyContext = { atOf: (path: string) => number | undefined; packs: (key: PackKey) => unknown[] };

function mergeItems<T extends { id?: unknown }>(list: T[], collection: string, changes: RemoteChange[], ctx: ApplyContext): T[] {
  const mine = changes.filter(c => collectionOf(c.path) === collection);
  if (!mine.length) return list;
  const touched = new Set(mine.map(c => c.path));
  const pathOf = (item: T) => typeof item.id === 'string' ? itemPath(collection, item.id) : '';
  const next = list.filter(item => !touched.has(pathOf(item)));
  for (const change of mine) if (change.data) next.push(change.data as T);
  const order = ORDER[collection] ?? 'asc';
  const missing = order === 'asc' ? Number.MAX_SAFE_INTEGER : Number.MIN_SAFE_INTEGER;
  // Itens ainda sem posição gravada (recém-criados aqui) ficam onde os novos ficam.
  return next.map((item, index) => ({ item, index, path: pathOf(item), at: ctx.atOf(pathOf(item)) ?? (order === 'asc' ? missing : -missing) }))
    .sort((a, b) => atOrder(order)(a, b) || a.index - b.index).map(row => row.item);
}

export function applyDatasetChanges(dataset: HubDataset, changes: RemoteChange[], ctx: ApplyContext): HubDataset {
  let next = dataset;
  const set = (key: keyof HubDataset, value: unknown) => {
    if (value === (next as unknown as Record<string, unknown>)[key]) return;
    next = { ...next, [key]: value } as HubDataset;
  };
  const touched = new Set(changes.map(c => collectionOf(c.path)));
  for (const key of ITEM_KEYS) {
    if (touched.has(ITEM_SPECS[key].collection)) set(key, mergeItems((dataset[key] ?? []) as { id?: unknown }[], ITEM_SPECS[key].collection, changes, ctx));
  }
  const pei = changes.filter(c => collectionOf(c.path) === PEI_COLLECTION);
  if (pei.length) {
    const records = { ...dataset.peiRecords };
    for (const change of pei) {
      const key = decodeId(docIdOf(change.path));
      if (change.data) records[key] = change.data as unknown as HubDataset['peiRecords'][string]; else delete records[key];
    }
    set('peiRecords', records);
  }
  const packs = new Set(changes.filter(c => collectionOf(c.path) === PACK_COLLECTION).map(c => docIdOf(c.path).replace(/-\d+$/, '')));
  for (const key of PACK_KEYS) if (packs.has(key)) set(key, ctx.packs(key));
  const meta = changes.find(c => c.path === META_PATH);
  if (meta?.data) {
    set('sourceInfo', meta.data.sourceInfo && typeof meta.data.sourceInfo === 'object' ? meta.data.sourceInfo : dataset.sourceInfo);
    if (meta.data.sourceMode === 'local') set('sourceMode', 'local');
  }
  return next;
}

export function applyEntryChanges(entries: WorkspaceEntry[], changes: RemoteChange[], ctx: ApplyContext): WorkspaceEntry[] {
  return mergeItems(entries, ENTRIES_COLLECTION, changes, ctx);
}

// ── O que gravar depois de uma alteração feita nesta tela ──
/** `prev`: o que o banco tinha antes, quando o documento já existia (para gravar só os campos alterados). */
export type PushPlan = { writes: { path: string; json: string; prev?: string }[]; deletes: string[] };
/**
 * `seen`: como cada documento estava nesta tela no último envio. `server`: o que o banco tem (ou vai ter,
 * para gravações já enviadas). Só vai para o banco o que mudou nesta tela desde o último envio,
 * para nunca devolver ao banco uma versão antiga de algo que outra pessoa acabou de alterar.
 * Atualiza `seen` e `server` no lugar.
 */
export function planPush(docs: Map<string, string>, seen: Map<string, string>, server: Map<string, string>): PushPlan {
  const plan: PushPlan = { writes: [], deletes: [] };
  for (const [path, json] of docs) {
    if (seen.get(path) === json) continue;
    seen.set(path, json);
    if (server.get(path) === json) continue;
    if (isAppendOnly(path) && server.has(path)) continue;
    const prev = server.get(path);
    plan.writes.push(prev === undefined ? { path, json } : { path, json, prev });
    server.set(path, json);
  }
  for (const path of [...seen.keys()]) {
    if (docs.has(path)) continue;
    seen.delete(path);
    if (!server.has(path) || isAppendOnly(path)) continue;
    plan.deletes.push(path);
    server.delete(path);
  }
  return plan;
}

/**
 * Campos de primeiro nível que mudaram entre duas versões de um documento.
 * Gravando só esses campos, duas pessoas que alteram campos diferentes do mesmo item não apagam a mudança uma da outra.
 */
export function changedFields(prev: string, next: string): { set: Record<string, unknown>; removed: string[] } {
  const before = JSON.parse(prev) as DocData;
  const after = JSON.parse(next) as DocData;
  const set: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(after)) if (canonical(value) !== canonical(before[key])) set[key] = value;
  return { set, removed: Object.keys(before).filter(key => !(key in after)) };
}

/** Ordem de gravação dos itens novos: o mais antigo primeiro, para a lista voltar na mesma ordem. */
export function chronological(paths: string[], docs: Map<string, string>): string[] {
  const position = new Map([...docs.keys()].map((p, i) => [p, i]));
  return [...paths].sort((a, b) => {
    const order = ORDER[collectionOf(a)] ?? 'asc';
    const diff = (position.get(a) ?? 0) - (position.get(b) ?? 0);
    return collectionOf(a) === collectionOf(b) && order === 'desc' ? -diff : diff;
  });
}

/**
 * Estado a enviar numa importação (arquivo inicial ou cópia de segurança). A auditoria do arquivo não vai para o banco:
 * as regras só aceitam entradas em nome de quem grava, e reescrevê-las falsificaria o histórico. Ela continua no arquivo,
 * e a importação ganha uma entrada própria.
 */
export function importState(file: SharedState, actor: { uid: string; name: string }, timestamp: string): SharedState {
  const previous = file.dataset.auditLogs.length;
  const entry: AuditLog = {
    id: `aud_import_${Date.now()}`, actorUid: actor.uid, actorName: actor.name, actorRole: 'coordenacao',
    action: 'IMPORTACAO_BASE', targetType: 'dataset', targetId: 'base', timestamp,
    details: `Base importada: ${file.dataset.students.length} estudantes e ${file.entries.length} registros detalhados.`
      + (previous ? ` As ${previous} entradas de auditoria anteriores ficam só no arquivo importado.` : ''),
  };
  return { dataset: { ...file.dataset, auditLogs: [entry] }, entries: file.entries };
}
