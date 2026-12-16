import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function institutionalVercel(base,project,transport='functions') {
  if(!['functions','vercel'].includes(transport)) throw new Error('Transporte inválido.');
  if (typeof project!=='string'||!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)||project.startsWith('demo-')) {
    throw new Error('Informe o ID de um projeto Firebase institucional autorizado (não um emulador).');
  }
  const shell=base.headers?.find(item=>item.source==='/(.*)');
  if (!shell) throw new Error('Cabeçalhos base ausentes.');
  const auth='https://'+project+'.firebaseapp.com';
  const values={
    'Content-Security-Policy':[
      "default-src 'self'","script-src 'self' https://apis.google.com","style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:","font-src 'self' data:",
      ["connect-src 'self'","https://identitytoolkit.googleapis.com","https://securetoken.googleapis.com",
        "https://firestore.googleapis.com",auth,'https://us-central1-'+project+'.cloudfunctions.net'].join(' '),
      "frame-src "+auth,"object-src 'none'","frame-ancestors 'none'","base-uri 'none'","form-action 'self'",
    ].join('; '),
    'Cross-Origin-Opener-Policy':'same-origin-allow-popups',
    'Cache-Control':'no-store',
  };
  const headers=[...shell.headers.filter(h=>!Object.hasOwn(values,h.key)),...Object.entries(values).map(([key,value])=>({key,value}))];
  // Do not copy the old invitation rewrite or mix production/development projects.
  return {headers:[{source:'/(.*)',headers}]};
}

if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [project,output,transport]=process.argv.slice(2);
  if (!output||!output.endsWith('.json')) throw new Error('Uso: node scripts/institutional_vercel.mjs <projeto> <novo-arquivo.json>');
  const source=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  writeFileSync(output,JSON.stringify(institutionalVercel(source,project,transport),null,2)+'\n',{flag:'wx'});
}
