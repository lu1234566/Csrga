import { expect, test } from 'bun:test';
import { createPresentationDataset } from '../data/presentation';
import { canonicalDocument, makeDocCheck, reconciliationSummary, reviewLinks } from './reconciliation';

test('vínculos de Docs são canônicos, sem tokens, subdomínios falsos ou credenciais',()=>{
 expect(canonicalDocument('https://docs.google.com/document/u/1/d/synthetic-id/edit?usp=sharing#x'))
   .toEqual({id:'synthetic-id',href:'https://docs.google.com/document/d/synthetic-id/edit'});
 expect(canonicalDocument('https://docs.google.com.example.invalid/document/d/falso/edit')).toBeNull();
 expect(canonicalDocument('https://user:pass@docs.google.com/document/d/falso/edit')).toBeNull();
 expect(canonicalDocument('https://docs.google.com/spreadsheets/d/falso/edit')).toBeNull();
});
test('associação não valida acesso; editar a referência invalida a observação antiga',()=>{
 const data=createPresentationDataset(); const link=data.legacyLinks[0];
 expect(reconciliationSummary(data,reviewLinks(data,[])).unreviewed).toBe(2);
 const record=makeDocCheck({linkId:link.id,status:'opens'},link,2026,'2026-12-15')!;
 let rows=reviewLinks(data,[record]);
 expect(rows[0].status).toBe('opens');
 expect(rows[0].checkedAt).toBe('2026-12-15');
 const m=reconciliationSummary(data,rows);
 expect(m.linked).toBe(2);expect(m.unreviewed).toBe(1);expect(m.opens).toBe(1);expect(m.pending).toBe(2);
 expect(m.originalDocumentLinks).toBeUndefined();
 expect(makeDocCheck({linkId:link.id,status:'unreviewed'},link,2026,'2026-12-15')).toBeNull();
 link.googleDocUrl='https://docs.google.com/document/d/novo-id/edit';
 rows=reviewLinks(data,[record]);
 expect(rows[0].status).toBe('unreviewed');
});
