import {useMemo} from 'react';
import type {HubDataset} from '../types/pedagogical';
import type {WorkspaceEntry} from './WorkspaceV2';
import {auditBase} from '../lib/baseAudit';

export function BaseAuditPanel({dataset,entries,onHistory}:{dataset:HubDataset;entries:WorkspaceEntry[];onHistory:()=>void}){
 const a=useMemo(()=>auditBase(dataset,entries),[dataset,entries]);
 const errors=a.integrity.reduce((n,x)=>n+x.count,0);
 return <section className="card stack" aria-label="Controle de qualidade da base">
   <div className="card-head"><div><h2>Controle de qualidade da base</h2><p>Conferência automática da base atualmente aberta. Não modifica registros.</p></div></div>
   <p role="status" className={errors?'notice notice-danger':'notice notice-ok'}>{errors?errors+' inconsistências estruturais encontradas. Confira antes de continuar.':'Nenhuma inconsistência estrutural nos testes abaixo.'}</p>
   <div className="toolbar"><span className="status-pill">{a.students} estudantes</span><span className="status-pill">{a.links} vínculos</span><span className="status-pill">{a.snapshots} transcrições</span><span className="status-pill">{a.documentContent} com conteúdo</span><span className="status-pill">{a.emptyTemplates} modelos vazios</span></div>
   <details><summary>Ver verificações estruturais</summary><ul className="item-list">{a.integrity.map(c=><li className="milestone" key={c.label}><span>{c.label}</span><strong>{c.count}</strong></li>)}</ul></details>
   <h3 className="section-title">Pendências de conferência</h3>
   <ul className="item-list">{a.pendingData.map(c=><li className="milestone" key={c.label}><span>{c.label}</span><strong>{c.count}</strong></li>)}</ul>
   <button className="btn btn-secondary" type="button" onClick={onHistory}>Abrir fila de revisão histórica</button>
   <p className="item-meta">Campos ausentes não são preenchidos com suposições. Modelos vazios não são considerados atendimentos. Contagens podem mudar conforme a equipe trabalha.</p>
 </section>
}
