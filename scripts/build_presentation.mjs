import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dir = await mkdtemp(join(tmpdir(), 'mentoria-demo-'));
try {
  const env = { ...process.env, VITE_PRESENTATION_MODE: 'true', VITE_ENABLE_INSTITUTIONAL_MODE: 'false' };
  for (const key of ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID', 'DATABASE_ID', 'FUNCTIONS_REGION']) {
    env[`VITE_FIREBASE_${key}`] = '';
  }
  const result = spawnSync(process.execPath, ['run', 'build', '--outDir', dir], { stdio: 'inherit', env });
  if (result.status !== 0) throw result.error ?? new Error('O build da demonstração falhou.');

  const index = await readFile(join(dir, 'index.html'), 'utf8');
  const scripts = [...index.matchAll(/<script\s+type="module"\s+(?:crossorigin\s+)?src="\/(assets\/[^"]+)"\s*><\/script>/g)];
  const styles = [...index.matchAll(/<link\s+rel="stylesheet"\s+(?:crossorigin\s+)?href="\/(assets\/[^"]+)"\s*\/?\s*>/g)];
  if (scripts.length !== 1 || styles.length !== 1 || index.includes('modulepreload')) {
    throw new Error('O build não contém exatamente um script e uma folha de estilos independentes.');
  }
  const assets = await Promise.all([
    readFile(join(dir, scripts[0][1]), 'utf8'),
    readFile(join(dir, styles[0][1]), 'utf8'),
    readFile(join(dir, 'brand/positivo-internacional.jpg')),
  ]);
  const js = assets[0].replaceAll('/brand/positivo-internacional.jpg', `data:image/jpeg;base64,${assets[2].toString('base64')}`)
    .replace(/<\/script/gi, '<\\/script');
  const css = assets[1].replace(/<\/style/gi, '<\\/style');
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<link rel="icon" type="image/jpeg" href="data:image/jpeg;base64,${assets[2].toString('base64')}">
<title>Mentoria360 | Demonstração para a coordenação</title>
<style>${css}</style>
</head>
<body><div id="root"></div><script type="module">${js}</script></body>
</html>
`;
  const output = resolve(process.argv[2] ?? 'build/apresentacao/Mentoria360_Demonstracao.html');
  await mkdir(resolve(output, '..'), { recursive: true });
  await writeFile(output, html, { flag: 'wx' });
  console.log(`Demonstração offline pronta: ${output}`);
} finally {
  await rm(dir, { recursive: true, force: true });
}
