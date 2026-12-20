import { privateLinkMode } from './privateLink';
import { sharedConfigured } from './sharedConfig';
import type { DocumentSnapshot, HubDataset, LegacyLink, StaffRole } from '../types/pedagogical';
import { canonicalDocument } from './reconciliation';

export function documentSnapshot(dataset:HubDataset, link:LegacyLink):DocumentSnapshot|undefined {
  if(dataset.sourceMode!=='local')return undefined;
  const doc=canonicalDocument(link.googleDocUrl);
  return dataset.documentSnapshots?.find(s=>s.linkId===link.id&&s.studentId===link.studentId&&s.documentId===doc?.id);
}
export function canReadSnapshot(role:StaffRole,dataset:HubDataset,hostname:string){
  return role==='coordenacao'&&dataset.sourceMode==='local'&&(privateLinkMode||sharedConfigured||['localhost','127.0.0.1','[::1]'].includes(hostname));
}
export function snapshotStatus(s?:DocumentSnapshot){
  if(!s||s.status==='unverified')return 'Não verificado';
  if(s.status==='held')return 'Retido para conferência de identidade';
  if(s.status==='denied')return 'Acesso negado na conta testada';
  if(s.status==='error')return 'Não foi possível concluir a leitura';
  return s.hasContent?'Texto lido na conta testada':'Documento sem relato identificado (modelo)';
}
