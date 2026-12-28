// Rendert das geschlossene 3D-Hoftor als Standbild (public/img/tor-*.webp). Die Startseite zeigt es,
// bis three.js geladen ist. Nach Änderungen an src/scripts/tor/ neu erzeugen: node scripts-torbild.mjs
// Braucht Google Chrome, anderer Pfad über CHROME.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { build } from 'vite';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
/** Platz über dem Tor. Die Lage im Bild steht als Prozentwert auch in Hero.astro (.stand). */
const OBEN = 20;
// Bühne wie bei 1440 × 900 und 390 × 844, seitlich breiter, damit der Schatten nicht abreißt
const FORMATE = [
  { name: 'quer', breite: 1080, hoehe: 836, tor: { x: 201.6, y: 97.5, b: 676.8, h: 702.4 }, dichte: 2 },
  { name: 'hoch', breite: 560, hoehe: 780, tor: { x: 101, y: 358, b: 358, h: 371.5 }, dichte: 2.5 },
];

const ordner = mkdtempSync(join(tmpdir(), 'torbild-'));
try {
  const eingang = join(ordner, 'eingang.ts');
  writeFileSync(
    eingang,
    `import { baueSzene } from ${JSON.stringify(resolve('src/scripts/tor/szene.ts'))};
import { FORMATE } from ${JSON.stringify(resolve('src/scripts/tor/teile.ts'))};
for (const f of ${JSON.stringify(FORMATE)}) {
  Object.defineProperty(window, 'devicePixelRatio', { value: f.dichte, configurable: true });
  const c = document.createElement('canvas');
  const s = baueSzene(c, FORMATE.hoch, 4);
  s.anpassen(f);
  s.zeichnen({ offen: 0, naehe: 1, versatz: 0, mausX: 0, mausY: 0 });
  const p = document.createElement('p');
  p.id = f.name;
  p.textContent = c.toDataURL('image/png');
  document.body.append(p);
}`,
  );
  const { output } = [await build({
    configFile: false,
    logLevel: 'error',
    root: process.cwd(),
    build: { write: false, lib: { entry: eingang, formats: ['iife'], name: 'torbild' } },
  })].flat()[0];
  const seite = join(ordner, 'seite.html');
  writeFileSync(seite, `<!doctype html><meta charset="utf-8"><body><script>${output[0].code.replaceAll('</script', '<\\/script')}</script>`);
  const dom = execFileSync(
    CHROME,
    ['--headless=new', '--use-angle=metal', `--user-data-dir=${join(ordner, 'profil')}`, '--virtual-time-budget=5000', '--dump-dom', `file://${seite}`],
    { maxBuffer: 2 ** 28, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 },
  ).toString();
  for (const f of FORMATE) {
    const daten = dom.match(new RegExp(`<p id="${f.name}">data:image/png;base64,([^<]+)`))?.[1];
    if (!daten) throw new Error(`Kein Bild für „${f.name}“, WebGL in Chrome fehlt.`);
    const oben = Math.round((f.tor.y - OBEN) * f.dichte);
    const info = await sharp(Buffer.from(daten, 'base64'))
      .extract({ left: 0, top: oben, width: f.breite * f.dichte, height: Math.floor(f.hoehe * f.dichte) - oben })
      .webp({ quality: 82, alphaQuality: 90, effort: 6 })
      .toFile(`public/img/tor-${f.name}.webp`);
    const prozent = (n) => `${(n * 100).toFixed(3)}%`;
    console.log(`tor-${f.name}.webp ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB, left -${prozent(f.tor.x / f.tor.b)}, top -${prozent(OBEN / f.tor.h)}, width ${prozent(f.breite / f.tor.b)}`);
  }
} finally {
  rmSync(ordner, { recursive: true, force: true });
}
