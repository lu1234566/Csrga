import {test,expect} from 'bun:test';
import {syntheticPrivateBase} from './syntheticPrivateFixture';
import {auditBase} from './baseAudit';
test('auditoria detecta ID duplicado e não altera a origem',()=>{
 const d=syntheticPrivateBase(),snapshot=JSON.stringify(d);
 const a=auditBase(d);
 expect(a.students).toBe(d.students.length);expect(JSON.stringify(d)).toBe(snapshot);
 d.students.push({...d.students[0]});
 expect(auditBase(d).integrity[0].count).toBe(1);
});
