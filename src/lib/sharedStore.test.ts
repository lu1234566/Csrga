import { describe, expect, test } from 'bun:test';
import { syntheticPrivateBase } from './syntheticPrivateFixture';
import {
  META_PATH, applyDatasetChanges, emptyDataset, importState, applyEntryChanges, canonical, decodeId, encodeId, fromDocs, packItems, planPush, stripMeta, toDocs,
  type DocData, type SharedState,
} from './sharedStore';
import type { HubDataset, LegacyLink, TimelineRecord } from '../types/pedagogical';

function base(): SharedState {
  const dataset: HubDataset = syntheticPrivateBase();
  dataset.timelineRecords = [
    { id: 'tl-new', studentId: 'synthetic', classCode: 'SEM_TURMA', authorUid: 'u', authorName: 'A', category: 'observation', occurredAt: '2026-03-02', summary: 'novo', actionItems: '', followUpDate: '', followUpStatus: 'aberto', visibilityLevel: 'geral' } as TimelineRecord,
    { id: 'tl-old', studentId: 'synthetic', classCode: 'SEM_TURMA', authorUid: 'u', authorName: 'A', category: 'observation', occurredAt: '2026-03-01', summary: 'antigo', actionItems: '', followUpDate: '', followUpStatus: 'aberto', visibilityLevel: 'geral' } as TimelineRecord,
  ];
  dataset.legacyLinks = Array.from({ length: 600 }, (_, i) => ({ id: 'l' + i, studentId: 'synthetic', classCode: 'SEM_TURMA', category: 'CAS', title: 'Doc ' + i, googleDocUrl: 'https://docs.google.com/document/d/x' + i, migratedAt: '2026-01-01' } as LegacyLink));
  dataset.peiRecords = { synthetic: { studentId: 'synthetic', peiSummary: 'resumo', accommodations: '', lastReviewDate: '' } };
  return { dataset, entries: [{ id: 'w1', moduleId: 'club', studentId: 'synthetic', year: 2026, title: 'Clube', status: 'Ativo', values: { a: '1' }, updatedAt: 'x' }] };
}
/** Simula o banco: guarda cada documento com os campos de controle, como o Firestore devolve. */
function store(docs: Map<string, string>) {
  const out = new Map<string, DocData>();
  let at = 0;
  for (const [path, json] of docs) out.set(path, { ...(JSON.parse(json) as DocData), _at: path.startsWith('timeline_records/') ? 1000 - at++ : at++, _by: 'u' });
  return out;
}

describe('base compartilhada: conversão', () => {
  test('ida e volta preserva o conteúdo e a ordem', () => {
    const state = base();
    const back = fromDocs(store(toDocs(state)));
    expect(canonical(back.dataset.students)).toBe(canonical(state.dataset.students));
    expect(back.dataset.timelineRecords.map(r => r.id)).toEqual(['tl-new', 'tl-old']);
    expect(back.dataset.legacyLinks.map(l => l.id)).toEqual(state.dataset.legacyLinks.map(l => l.id));
    expect(back.dataset.peiRecords.synthetic.peiSummary).toBe('resumo');
    expect(back.entries[0].values.a).toBe('1');
    expect(back.dataset.sourceMode).toBe('local');
    expect(back.dataset.sourceInfo?.namedRows).toBe(1);
    // Recarregado, gera exatamente os mesmos documentos: nada para regravar.
    expect([...toDocs(back)]).toEqual([...toDocs(state)]);
  });
  test('vínculos ficam em poucos pacotes', () => {
    const packs = [...toDocs(base()).keys()].filter(p => p.startsWith('packs/legacyLinks'));
    expect(packs).toEqual(['packs/legacyLinks-0', 'packs/legacyLinks-1', 'packs/legacyLinks-2']);
  });
  test('ids fora do padrão são codificados e voltam iguais', () => {
    for (const id of ['abc_1-2', 'com/barra', 'ação ç', '__x__', '.']) expect(decodeId(encodeId(id))).toBe(id);
    expect(encodeId('com/barra')).not.toContain('/');
  });
  test('JSON canônico ignora ordem das chaves e campos indefinidos', () => {
    expect(canonical({ b: 1, a: { d: undefined, c: [1, 2] } })).toBe(canonical({ a: { c: [1, 2] }, b: 1 }));
    expect(stripMeta({ a: 1, _at: 2, _by: 'u' })).toEqual({ a: 1 });
  });
});

describe('base compartilhada: envio', () => {
  test('só envia o que mudou nesta tela', () => {
    const state = base();
    const server = new Map(toDocs(state));
    const seen = new Map(server);
    const student = { ...state.dataset.students[0], councilSummary: 'Nova anotação' };
    const next: SharedState = { ...state, dataset: { ...state.dataset, students: [student] } };
    const plan = planPush(toDocs(next), seen, server);
    expect(plan.writes.map(w => w.path)).toEqual(['students/synthetic']);
    expect(plan.deletes).toEqual([]);
    expect(planPush(toDocs(next), seen, server).writes).toEqual([]);
  });
  test('exclusão vira remoção do documento; auditoria nunca é apagada', () => {
    const state = base();
    state.dataset.auditLogs = [{ id: 'a1', actorUid: 'u', actorName: 'A', actorRole: 'coordenacao', action: 'X', targetType: 't', targetId: 'i', details: '', timestamp: '' }];
    const server = new Map(toDocs(state));
    const seen = new Map(server);
    const next: SharedState = { entries: [], dataset: { ...state.dataset, auditLogs: [], students: [] } };
    const plan = planPush(toDocs(next), seen, server);
    expect(plan.deletes.sort()).toEqual(['students/synthetic', 'workspace_entries/w1']);
  });
  test('não devolve ao banco versão antiga de algo que outra pessoa alterou', () => {
    const state = base();
    const server = new Map(toDocs(state));
    const seen = new Map(server);
    // Outra pessoa alterou o estudante; o banco já tem a versão nova, a tela ainda não recebeu.
    server.set('students/synthetic', canonical({ ...state.dataset.students[0], fullName: 'Nome corrigido' }));
    const mine = { ...state.entries[0], title: 'Clube de xadrez' };
    expect(planPush(toDocs({ ...state, entries: [mine] }), seen, server).writes.map(w => w.path)).toEqual(['workspace_entries/w1']);
  });
  test('base vazia: importação grava tudo, inclusive o marcador', () => {
    const plan = planPush(toDocs(base()), new Map(), new Map());
    expect(plan.writes.some(w => w.path === META_PATH)).toBe(true);
    expect(plan.writes.length).toBe(toDocs(base()).size);
  });
});

describe('base compartilhada: mudanças recebidas', () => {
  const ctx = (docs: Map<string, DocData>) => ({ atOf: (p: string) => docs.get(p)?._at as number | undefined, packs: (k: Parameters<typeof packItems>[1]) => packItems(docs, k) });
  test('estudante alterado por outra pessoa entra na tela sem mexer no resto', () => {
    const state = base();
    const docs = store(toDocs(state));
    const changed = { ...state.dataset.students[0], fullName: 'Nome corrigido' };
    const next = applyDatasetChanges(state.dataset, [{ path: 'students/synthetic', data: changed }], ctx(docs));
    expect(next.students[0].fullName).toBe('Nome corrigido');
    expect(next.legacyLinks).toBe(state.dataset.legacyLinks);
    expect(applyDatasetChanges(state.dataset, [], ctx(docs))).toBe(state.dataset);
  });
  test('registro novo de outra pessoa aparece no topo; removido some', () => {
    const state = base();
    const docs = store(toDocs(state));
    const record = { ...state.dataset.timelineRecords[0], id: 'tl-other', summary: 'de outra pessoa' };
    docs.set('timeline_records/tl-other', { ...record, _at: 5000, _by: 'v' });
    let next = applyDatasetChanges(state.dataset, [{ path: 'timeline_records/tl-other', data: record }], ctx(docs));
    expect(next.timelineRecords.map(r => r.id)).toEqual(['tl-other', 'tl-new', 'tl-old']);
    next = applyDatasetChanges(next, [{ path: 'timeline_records/tl-new', data: null }], ctx(docs));
    expect(next.timelineRecords.map(r => r.id)).toEqual(['tl-other', 'tl-old']);
    expect(applyEntryChanges(state.entries, [{ path: 'workspace_entries/w1', data: null }], ctx(docs))).toEqual([]);
  });
  test('PEI e pacotes recebidos', () => {
    const state = base();
    const docs = store(toDocs(state));
    const pack = docs.get('packs/legacyLinks-0')!;
    docs.set('packs/legacyLinks-0', { ...pack, items: (pack.items as LegacyLink[]).map((l, i) => i === 0 ? { ...l, title: 'Renomeado' } : l) });
    const next = applyDatasetChanges(state.dataset, [
      { path: 'packs/legacyLinks-0', data: stripMeta(docs.get('packs/legacyLinks-0')!) },
      { path: 'pei_records/synthetic', data: null },
    ], ctx(docs));
    expect(next.legacyLinks[0].title).toBe('Renomeado');
    expect(next.legacyLinks.length).toBe(600);
    expect(next.peiRecords).toEqual({});
  });
});

test('importação: a auditoria do arquivo fica no arquivo e a importação ganha a própria entrada', () => {
  const dataset = { ...emptyDataset(), students: [{ id: 's1' }] as unknown as HubDataset['students'],
    auditLogs: [{ id: 'old', actorUid: 'outra-pessoa', actorName: 'Outra', actorRole: 'coordenacao', action: 'X', targetType: 't', targetId: 'i', details: '', timestamp: '2026-12-01 10:00' }] } as HubDataset;
  const state = importState({ dataset, entries: [] }, { uid: 'uid-ana', name: 'Ana' }, '2026-12-20 10:00');
  expect(state.dataset.auditLogs).toHaveLength(1);
  expect(state.dataset.auditLogs[0]).toMatchObject({ actorUid: 'uid-ana', action: 'IMPORTACAO_BASE', timestamp: '2026-12-20 10:00' });
  expect(state.dataset.auditLogs[0].details).toContain('1 entradas de auditoria anteriores');
  expect(state.dataset.students).toBe(dataset.students);
  expect(dataset.auditLogs).toHaveLength(1);
});
