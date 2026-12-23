// Bricht ab, wenn der fertige Build nicht online gehen darf: Pflichtseiten fehlen, Pflichtangaben
// stehen noch als Platzhalter da oder er wurde ohne echte Adresse (SITE_URL) gebaut.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Ein anderer Ausgabeordner lässt sich als Argument angeben: node scripts-check.mjs /tmp/build
const dist = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('./dist/', import.meta.url));
const seiten = join(dist, 'client');
const fehler = [];

for (const seite of ['', 'impressum', 'datenschutz']) {
  const datei = join(seite, 'index.html');
  if (!existsSync(join(seiten, datei))) fehler.push(`${datei} fehlt im Build`);
}
if (!existsSync(join(dist, 'server', 'entry.mjs'))) fehler.push('server/entry.mjs fehlt im Build');

const dateien = existsSync(seiten) ? readdirSync(seiten, { recursive: true }).map(String).filter((f) => f.endsWith('.html')) : [];
for (const datei of dateien) {
  if (readFileSync(join(seiten, datei), 'utf8').includes('data-pflicht-offen')) {
    fehler.push(`${datei}: Pflichtangabe fehlt (src/site.ts, ANBIETER oder HOSTER)`);
  }
}

// Die Adresse steht als Canonical in jeder Seite. Mit localhost vertraut der Server außerdem dem
// Proxy nicht, dann scheitern alle Formulare.
const start = join(seiten, 'index.html');
if (existsSync(start)) {
  const canonical = /<link rel="canonical" href="([^"]+)"/.exec(readFileSync(start, 'utf8'))?.[1];
  const adresse = canonical && URL.canParse(canonical) ? new URL(canonical) : null;
  if (!adresse) fehler.push('index.html: keine gültige Canonical-Adresse');
  else if (/^(localhost|127\.|0\.0\.0\.0|\[)/.test(adresse.hostname) || adresse.hostname.endsWith('.localhost')) {
    fehler.push(`Gebaut mit ${adresse.origin}. SITE_URL auf die echte Adresse setzen und neu bauen.`);
  } else if (adresse.protocol !== 'https:') {
    fehler.push(`Gebaut mit ${adresse.origin}. SITE_URL muss mit https:// beginnen.`);
  }
}

if (fehler.length) {
  console.error('Nicht veröffentlichen:\n- ' + fehler.join('\n- '));
  process.exit(1);
}
console.log(`Build in Ordnung (${dateien.length} Seiten geprüft).`);
