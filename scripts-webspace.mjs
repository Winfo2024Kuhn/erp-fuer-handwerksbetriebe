// Baut die Website als reine Dateien fürs Webhosting nach dist/webspace, samt PHP-Skript für Anfragen.
// Anleitung: webhosting/README.md
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const env = { SITE_URL: 'https://handwerkerprogramm.com', ...process.env, PUBLIC_OHNE_SERVER: 'ja' };
const lauf = (...args) => execFileSync(process.execPath, args, { stdio: 'inherit', env });
lauf('node_modules/astro/bin/astro.mjs', 'build');
lauf('scripts-check.mjs');

const ziel = 'dist/webspace';
rmSync(ziel, { recursive: true, force: true });
cpSync('dist/client', ziel, { recursive: true });
cpSync('webhosting', ziel, { recursive: true, filter: (pfad) => !/README\.md$|\.DS_Store$/.test(pfad) });
if (!existsSync(`${ziel}/anfrage/index.html`) || !readFileSync(`${ziel}/anfrage/index.html`, 'utf8').includes('action="/anfrage.php"')) {
  throw new Error('Das Anfrageformular fehlt oder zeigt nicht auf anfrage.php');
}
// Daran erkennt scripts-hochladen.sh, dass genau dieses Paket online ist.
writeFileSync(`${ziel}/stand.txt`, `${randomUUID()}\n`);
console.log(`Fertig zum Hochladen: ${ziel}`);
