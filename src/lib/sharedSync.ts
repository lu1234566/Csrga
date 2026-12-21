/**
 * Mantém a tela e o Firestore iguais: lê a base ao entrar, recebe em tempo real o que outras pessoas
 * da coordenação alteram e grava, logo depois de cada alteração, só os documentos que mudaram.
 * Em caso de edição simultânea do mesmo documento, vale a última gravação que chegar ao banco.
 */
import { collection, deleteField, doc, getDocFromServer, limit, onSnapshot, orderBy, query, runTransaction, writeBatch, type DocumentChange, type Firestore, type Unsubscribe } from 'firebase/firestore';
import {
  AUDIT_COLLECTION, AUDIT_WINDOW, LISTENED_COLLECTIONS, META_PATH, PACK_COLLECTION, canonical, changedFields, chronological, collectionOf, encodeId, fromDocs, packItems,
  planPush, stripMeta, toDocs, type ApplyContext, type DocData, type PushPlan, type RemoteChange, type SharedState,
} from './sharedStore';
import type { HistoricalItem } from './historicalReview';
import type { AuditLog } from '../types/pedagogical';

export type SyncStatus = { pending: number; error: string; savedAt: number | null };
type Handlers = { onStatus: (status: SyncStatus) => void; onFatal: (message: string) => void };

const BATCH_OPS = 20;
const BATCH_CHARS = 3_000_000;

export function describeFirestoreError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  if (code.endsWith('permission-denied')) return 'O banco recusou a gravação: sua conta não tem permissão (ou o acesso foi retirado).';
  if (code.endsWith('resource-exhausted')) return 'O limite diário do banco foi atingido. Tente de novo mais tarde.';
  if (code.endsWith('invalid-argument')) return 'O banco recusou o formato de um registro.';
  if (code.endsWith('unauthenticated')) return 'A sessão do Google expirou. Saia e entre de novo.';
  return 'O banco não confirmou a gravação.';
}

export class SharedSync {
  /** Documentos como estão no banco, com os campos de controle. */
  private mirror = new Map<string, DocData>();
  /** JSON canônico do que o banco tem, ou terá quando as gravações enviadas forem confirmadas. */
  private server = new Map<string, string>();
  /** JSON canônico de cada documento como estava na tela no último envio. */
  private seen = new Map<string, string>();
  private atOf = new Map<string, number>();
  private lastAt = 0;
  private unsubs: Unsubscribe[] = [];
  private loaded = false;
  private stopped = false;
  private status: SyncStatus = { pending: 0, error: '', savedAt: null };
  private remoteFn: ((changes: RemoteChange[]) => void) | null = null;
  private remoteQueue: RemoteChange[] = [];
  readonly context: ApplyContext = { atOf: path => this.atOf.get(path), packs: key => packItems(this.mirror, key) };

  constructor(private db: Firestore, private uid: string, private handlers: Handlers) {}

  /** Lê toda a base. Devolve null quando a base ainda não foi importada. */
  start(): Promise<SharedState | null> {
    return new Promise((resolve, reject) => {
      const sources = [
        ...LISTENED_COLLECTIONS.map(name => ({ name, source: collection(this.db, name) })),
        { name: AUDIT_COLLECTION, source: query(collection(this.db, AUDIT_COLLECTION), orderBy('_at', 'desc'), limit(AUDIT_WINDOW)) },
      ];
      const waiting = new Set(sources.map(s => s.name));
      const finish = () => {
        if (this.loaded || waiting.size) return;
        this.loaded = true;
        for (const [path, data] of this.mirror) this.server.set(path, canonical(stripMeta(data)));
        if (!this.mirror.has(META_PATH)) { resolve(null); return; }
        const state = fromDocs(this.mirror);
        this.seen = toDocs(state);
        resolve(state);
      };
      for (const { name, source } of sources) {
        // Com metadados: a confirmação de cada gravação também chega aqui, e a leitura inicial só vale vinda do servidor
        // (sem internet, uma base "vazia" do cache poderia levar alguém a reimportar por cima do trabalho da equipe).
        this.unsubs.push(onSnapshot(source, { includeMetadataChanges: true }, snapshot => {
          if (this.stopped) return;
          const changes = snapshot.docChanges({ includeMetadataChanges: true });
          if (!this.loaded) {
            for (const change of changes) this.remember(change);
            if (!snapshot.metadata.fromCache) { waiting.delete(name); finish(); }
            return;
          }
          this.receive(changes);
        }, error => {
          if (!this.loaded) { this.stop(); reject(error); } else if (!this.stopped) this.handlers.onFatal(describeFirestoreError(error));
        }));
      }
    });
  }

  stop() { this.stopped = true; this.unsubs.splice(0).forEach(unsub => unsub()); }
  get pending() { return this.status.pending; }

  /** A tela recebe aqui o que outras pessoas alteraram; o que chegou antes de a tela abrir fica guardado. */
  onRemote(fn: ((changes: RemoteChange[]) => void) | null) {
    this.remoteFn = fn;
    if (fn && this.remoteQueue.length) fn(this.remoteQueue.splice(0));
  }

  /** Grava o que mudou na tela desde o último envio. Erros aparecem no estado da sincronização. */
  push(state: SharedState): void {
    if (!this.loaded || this.stopped) return;
    const docs = toDocs(state);
    void this.commit(planPush(docs, this.seen, this.server), docs).catch(() => undefined);
  }

  /** A revisão é uma criação condicional, não um upsert. Duas pessoas não podem
   * confirmar a mesma origem em paralelo e substituir o trabalho uma da outra.
   * Não há alteração otimista: o listener normal distribui somente a gravação confirmada. */
  async createReviewedHistory(item: HistoricalItem, audit: AuditLog): Promise<void> {
    if (!this.loaded || this.stopped) throw new Error('Base compartilhada indisponível.');
    const recordRef=doc(this.db,item.kind==='document'?'timeline_records':'academic_milestones',encodeId(item.record.id));
    const studentRef=doc(this.db,'students',encodeId(item.record.studentId));
    const auditRef=doc(this.db,AUDIT_COLLECTION,encodeId(audit.id));
    const at=this.nextAt(), auditAt=this.nextAt();
    this.setStatus({pending:this.status.pending+1,error:''});
    try {
      await runTransaction(this.db,async tx=>{
        const existing=await tx.get(recordRef);
        const student=await tx.get(studentRef);
        if(existing.exists())throw new Error('Esta origem já foi registrada por outra pessoa.');
        if(!student.exists())throw new Error('Estudante não localizado na base compartilhada.');
        tx.set(recordRef,{...item.record,_at:at,_by:this.uid});
        tx.set(auditRef,{...audit,_at:auditAt,_by:this.uid});
      });
      this.setStatus({pending:this.status.pending-1,savedAt:Date.now()});
    } catch(error) {
      const message=(error instanceof Error&&(/^(Esta origem|Estudante não localizado)/.test(error.message)))
        ?error.message:describeFirestoreError(error);
      this.setStatus({pending:this.status.pending-1,error:message});
      throw new Error(message);
    }
  }

  /** Primeira carga da base: grava tudo e, por último, o marcador de base pronta. */
  async importAll(state: SharedState, onProgress?: (done: number, total: number) => void): Promise<void> {
    if (!this.loaded || this.stopped) throw new Error('Base compartilhada indisponível.');
    if ((await getDocFromServer(doc(this.db, META_PATH))).exists()) throw new Error('A base já foi importada por outra pessoa. Saia e entre de novo para abrir.');
    const docs = toDocs(state);
    const meta = docs.get(META_PATH)!;
    docs.delete(META_PATH);
    await this.commit(planPush(docs, this.seen, this.server), docs, onProgress);
    docs.set(META_PATH, meta);
    await this.commit(planPush(docs, this.seen, this.server), docs);
  }

  private nextAt() { this.lastAt = Math.max(Date.now() * 1000, this.lastAt + 1); return this.lastAt; }

  private remember(change: DocumentChange) {
    const path = change.doc.ref.path;
    if (change.type === 'removed') { this.mirror.delete(path); this.atOf.delete(path); return null; }
    const data = change.doc.data();
    this.mirror.set(path, data);
    if (typeof data._at === 'number') this.atOf.set(path, data._at);
    return data;
  }

  private receive(changes: DocumentChange[]) {
    const remote: RemoteChange[] = [];
    for (const change of changes) {
      // Eco das gravações desta tela, antes da confirmação do banco.
      if (change.doc.metadata.hasPendingWrites) continue;
      const path = change.doc.ref.path;
      const data = this.remember(change);
      if (!data) {
        if (!this.server.has(path)) continue;
        this.server.delete(path);
        remote.push({ path, data: null });
        continue;
      }
      const clean = stripMeta(data);
      const json = canonical(clean);
      if (this.server.get(path) === json) continue;
      this.server.set(path, json);
      remote.push({ path, data: clean });
    }
    if (!remote.length) return;
    if (this.remoteFn) this.remoteFn(remote); else this.remoteQueue.push(...remote);
  }

  private setStatus(next: Partial<SyncStatus>) {
    this.status = { ...this.status, ...next };
    if (!this.stopped) this.handlers.onStatus(this.status);
  }

  private async commit(plan: PushPlan, docs: Map<string, string>, onProgress?: (done: number, total: number) => void): Promise<void> {
    const json = new Map(plan.writes.map(w => [w.path, w.json]));
    const prevOf = new Map(plan.writes.map(w => [w.path, w.prev]));
    const ops: { path: string; data: DocData | null; size: number; fields?: string[] }[] = [];
    for (const path of chronological([...json.keys()], docs)) {
      const body = json.get(path)!;
      const collectionName = collectionOf(path);
      let at = collectionName === PACK_COLLECTION ? Number((JSON.parse(body) as { k?: number }).k ?? 0) : path === META_PATH ? 0 : this.atOf.get(path);
      if (at === undefined) { at = this.nextAt(); this.atOf.set(path, at); }
      const prev = prevOf.get(path);
      if (prev !== undefined && collectionName !== PACK_COLLECTION && path !== META_PATH) {
        // Item que já existe: só os campos alterados, para não desfazer o que outra pessoa mudou em outro campo.
        const { set, removed } = changedFields(prev, body);
        const data: DocData = { ...set, _at: at, _by: this.uid };
        for (const key of removed) data[key] = deleteField();
        ops.push({ path, data, size: body.length, fields: Object.keys(data) });
        continue;
      }
      ops.push({ path, data: { ...(JSON.parse(body) as DocData), _at: at, _by: this.uid }, size: body.length });
    }
    for (const path of plan.deletes) ops.push({ path, data: null, size: 0 });
    if (!ops.length) return;
    const batches: typeof ops[] = [];
    let current: typeof ops = [];
    let size = 0;
    for (const op of ops) {
      if (current.length && (current.length >= BATCH_OPS || size + op.size > BATCH_CHARS)) { batches.push(current); current = []; size = 0; }
      current.push(op); size += op.size;
    }
    if (current.length) batches.push(current);
    this.setStatus({ pending: this.status.pending + batches.length, error: '' });
    let done = 0;
    let failure: unknown = null;
    await Promise.all(batches.map(async group => {
      const batch = writeBatch(this.db);
      for (const op of group) {
        const ref = doc(this.db, op.path);
        if (op.data && op.fields) batch.set(ref, op.data, { mergeFields: op.fields });
        else if (op.data) batch.set(ref, op.data); else batch.delete(ref);
      }
      try {
        await batch.commit();
        done += group.length;
        onProgress?.(done, ops.length);
        this.setStatus({ pending: this.status.pending - 1, savedAt: Date.now() });
      } catch (error) {
        // O próprio Firestore desfaz a mudança na tela local; o aviso explica o motivo.
        failure ??= error;
        this.setStatus({ pending: this.status.pending - 1, error: describeFirestoreError(error) });
      }
    }));
    if (failure) throw failure;
  }
}
