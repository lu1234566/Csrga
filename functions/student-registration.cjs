const { createHash } = require('node:crypto');
const { staff } = require('./policy.cjs');

const ROSTER_LIMIT = 1000;
const MAX_BATCH = 490; // Leaves room for the transaction marker, receipt and server audit.
const keys = 'name ra email classCode year stage status interests clubs olympiads'.split(' ');
const classes = ['1MIN1','2MIN1','2MIN2','3MIN1','SEM_TURMA'];
const str = x => typeof x === 'string' ? x : '';
const nameKey = x => str(x).trim().normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/\s+/g,' ');
const raKey = x => str(x).trim().toUpperCase();
const emailKey = x => str(x).trim().toLowerCase();
const studentKey = s => nameKey(s.fullName)+'|'+s.classCode+'|'+s.academicYear;
const hash = x => createHash('sha256').update(x).digest('hex');

function registrationHandler(db, HttpsError, timestamp) {
  const fail = (code, msg) => { throw new HttpsError(code,msg); };
  return async ({ auth, data }) => {
    if (!auth) fail('unauthenticated','Faça login institucional.');
    const { requestId, source, rows } = data ?? {};
    if (!/^[0-9a-f-]{36}$/i.test(typeof requestId === 'string' ? requestId : '') ||
      !['manual','batch'].includes(source) || !Array.isArray(rows) || !rows.length ||
      rows.length > MAX_BATCH || (source==='manual' && rows.length!==1)) {
      fail('invalid-argument','Pedido de cadastro inválido.');
    }
    const students = rows.map((row, index) => {
      const input = row?.input;
      const invalid = () => fail('invalid-argument','Dados inválidos no item '+(index+1)+'; nada foi cadastrado.');
      if (!input || typeof input !== 'object' || Object.keys(input).length!==keys.length ||
        keys.some(k => typeof input[k] !== 'string' || input[k].length>1100)) return invalid();
      const fullName=input.name.trim().replace(/\s+/g,' ');
      const raCode=raKey(input.ra), institutionalEmail=emailKey(input.email);
      const classCode=input.classCode.trim().toUpperCase().replace(/^SEM TURMA$/,'SEM_TURMA');
      const academicYear=Number(input.year.trim());
      const programStage=input.stage.trim().toUpperCase()||(classCode==='1MIN1'?'MYP':classCode==='SEM_TURMA'?'':'DP');
      const status=nameKey(input.status)||'ativo';
      const values=s=>[...new Set(s.split('|').map(v=>v.trim()).filter(Boolean))];
      const areasOfInterest=values(input.interests), clubs=values(input.clubs), olympiads=values(input.olympiads);
      if (fullName.length<2 || fullName.length>140 || /^[=+@-]/.test(fullName) || !/^[A-Z0-9-]{4,24}$/.test(raCode) ||
        (institutionalEmail && (institutionalEmail.length>160 || !/^[-\w.!#$%&'*+/=?^_`{|}~]+@[\w.-]+\.[A-Za-z]{2,}$/.test(institutionalEmail))) ||
        !classes.includes(classCode) || !/^\d{4}$/.test(input.year.trim()) || academicYear<2024 || academicYear>2035 ||
        !['MYP','DP'].includes(programStage) || (classCode!=='SEM_TURMA' && programStage!==(classCode==='1MIN1'?'MYP':'DP')) ||
        !['ativo','transferido'].includes(status) ||
        [areasOfInterest,clubs,olympiads].some(list=>list.length>10||list.some(x=>x.length>80))) return invalid();
      return { fullName,raCode,institutionalEmail,classCode,academicYear,programStage,status,
        areasOfInterest,clubs,olympiads,hasPei:false,hasDietaryAlert:false,hasCareAlert:false,councilAlert:false };
    });
    const receipt = db.doc('registration_receipts/'+hash(auth.uid+'|'+requestId));
    const lock = db.doc('institution/registration_state');
    const fingerprint = hash(JSON.stringify({students,source}));
    return db.runTransaction(async tx => {
      const profile = await tx.get(db.doc('staff_profiles/'+auth.uid));
      const policy = await tx.get(db.doc('institution/policy'));
      if (staff(auth,profile.data(),policy.data())?.role!=='coordenacao') fail('permission-denied','Apenas a coordenação pode cadastrar.');
      const prior = await tx.get(receipt);
      if (prior.exists) {
        if (prior.data().fingerprint!==fingerprint) fail('failed-precondition','Esta solicitação pertence a outro cadastro.');
        return {count:prior.data().count};
      }
      await tx.get(lock); // Serializes unrelated batches too, including concurrent attempts into an empty roster.
      const roster = await tx.get(db.collection('students').limit(ROSTER_LIMIT+1));
      if (roster.size+students.length>ROSTER_LIMIT) fail('resource-exhausted','Limite do cadastro institucional atingido.');
      const all = roster.docs.map(doc=>doc.data());
      const ras = new Set(all.map(s=>raKey(s.raCode)).filter(Boolean));
      const emails = new Set(all.map(s=>emailKey(s.institutionalEmail)).filter(Boolean));
      const names = new Set(all.map(studentKey));
      for (const [i,s] of students.entries()) {
        const key=studentKey(s);
        if (ras.has(s.raCode)||names.has(key)||(s.institutionalEmail&&emails.has(s.institutionalEmail))) {
          fail('already-exists','Cadastro duplicado no item '+(i+1)+'; nada foi cadastrado. Atualize a lista e confira.');
        }
        ras.add(s.raCode); names.add(key);
        if (s.institutionalEmail) emails.add(s.institutionalEmail);
      }
      const now=timestamp();
      for (const s of students) tx.create(db.collection('students').doc(),{...s,createdAt:now,updatedAt:now});
      tx.set(lock,{updatedAt:now});
      tx.create(receipt,{fingerprint,count:students.length,createdAt:now});
      tx.create(db.collection('audit_logs').doc(),{
        actorUid:auth.uid,actorName:'Equipe institucional',actorRole:'coordenacao',
        action:'student.register',targetType:'students',targetId:'registration',
        details:source+': '+students.length+' cadastro(s)',createdAt:now,
      });
      return {count:students.length};
    });
  };
}
module.exports={registrationHandler,MAX_BATCH};
