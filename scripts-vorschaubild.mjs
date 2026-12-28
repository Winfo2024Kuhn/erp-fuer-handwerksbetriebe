// Rendert das Vorschaubild, das beim Teilen des Links erscheint (public/img/teilen-2.jpg): das offene 3D-Hoftor,
// davor Laptop und Handy aus dem ersten Abschnitt der Startseite. Aufruf nach dem Bauen der Seite:
//   npm run build && npm run vorschaubild
// Messenger behalten Bilder lange im Speicher. Bei einem neuen Bild deshalb den Dateinamen ändern (auch in Base.astro).
// Braucht Google Chrome, anderer Pfad über CHROME.
import { execFile } from 'node:child_process';
import { createReadStream, existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { build } from 'vite';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BREITE = 1200;
const HOEHE = 630;
const DICHTE = 2;
/** Torrechteck im Bild. Die Seite passt den Rest daran an. */
const TOR = { x: 125, y: 222, b: 950, h: 415 };
/** Ziel unter 300 KB, darüber lassen manche Messenger das Bild weg. */
const MAX_BYTES = 300_000;

const wurzel = resolve('dist/client');
if (!existsSync(join(wurzel, 'index.html'))) throw new Error('Zuerst die Seite bauen: npm run build');

const vorlage = (skript) => `<!doctype html><html lang="de"><meta charset="utf-8"><body><div class="bild">
<div class="boden"></div><canvas></canvas>
<div class="kopfzeile"><img src="/img/icon-192.png" alt=""><b>Handwerkerprogramm</b><span>Angebote, Rechnungen, Zeiten, Nachkalkulation</span></div>
<h1>Kostenlose Handwerkersoftware</h1><div class="platz"></div></div>
<style>
  body { margin: 0; }
  .bild { position: relative; width: ${BREITE}px; height: ${HOEHE}px; overflow: hidden; background: var(--weiss); color: var(--ink); }
  .bild > * { position: absolute; }
  .boden { inset: auto 0 0; height: 74px; background: var(--ground-2); }
  canvas { inset: 0; width: 100%; height: 100%; }
  .kopfzeile { inset: 30px 44px auto; display: flex; align-items: center; gap: 14px; font-size: 27px; }
  .kopfzeile img { width: 44px; height: 44px; border-radius: 9px; }
  .kopfzeile span { margin-left: auto; font-size: 25px; font-weight: 500; }
  h1 { left: 42px; top: 86px; margin: 0; font-size: 107px; font-stretch: 62%; letter-spacing: -0.025em; line-height: 0.95; word-spacing: 0.05em; white-space: nowrap; }
  .platz { left: 50%; bottom: 26px; width: 610px; transform: translateX(-50%); }
  .platz .geraete { position: relative !important; inset: auto !important; width: 100% !important; opacity: 1 !important; animation: none !important; }
</style><script>${skript.replaceAll('</script', '<\\/script')}</script></body></html>`;

const ordner = mkdtempSync(join(tmpdir(), 'vorschaubild-'));
const eingang = join(ordner, 'eingang.ts');
writeFileSync(
  eingang,
  `import { baueSzene } from ${JSON.stringify(resolve('src/scripts/tor/szene.ts'))};
import { FORMATE } from ${JSON.stringify(resolve('src/scripts/tor/teile.ts'))};
const start = new DOMParser().parseFromString(await (await fetch('/index.html')).text(), 'text/html');
document.head.prepend(...[...start.querySelectorAll('link[rel="stylesheet"], style')].map((el) => document.importNode(el, true)));
const geraete = document.importNode(start.querySelector('[data-hero-geraete]')!, true);
geraete.querySelector('[data-hero-film]')!.outerHTML = '<img src="/img/programm/rundgang-1170.webp" alt="">';
geraete.querySelectorAll('img').forEach((el) => (el.sizes = '2000px'));
document.querySelector('.platz')!.append(geraete);
const c = document.querySelector('canvas')!;
const s = baueSzene(c, FORMATE.breit, ${DICHTE});
s.anpassen({ breite: ${BREITE}, hoehe: ${HOEHE}, tor: ${JSON.stringify(TOR)} });
s.zeichnen({ offen: 0.5, naehe: 1, versatz: 0, mausX: 0, mausY: 0 });
const bild = new Image();
bild.src = c.toDataURL('image/png');
bild.style.cssText = 'inset:0;width:100%;height:100%';
c.replaceWith(bild);`,
);

const TYPEN = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
let server;
try {
  const { output } = [await build({
    configFile: false,
    logLevel: 'error',
    root: process.cwd(),
    build: { write: false, target: 'esnext', lib: { entry: eingang, formats: ['es'] } },
  })].flat()[0];
  const seite = vorlage(output[0].code).replace('<script>', '<script type="module">');

  server = createServer((anfrage, antwort) => {
    const pfad = decodeURIComponent(new URL(anfrage.url, 'http://x').pathname);
    if (pfad === '/vorlage') return antwort.setHeader('Content-Type', 'text/html').end(seite);
    const datei = resolve(wurzel, `.${pfad}`);
    if (!datei.startsWith(wurzel + sep) || !existsSync(datei) || !statSync(datei).isFile()) return antwort.writeHead(404).end();
    antwort.setHeader('Content-Type', TYPEN[extname(datei)] ?? 'application/octet-stream');
    createReadStream(datei).pipe(antwort);
  });
  await new Promise((fertig) => server.listen(0, '127.0.0.1', fertig));

  const foto = join(ordner, 'foto.png');
  await promisify(execFile)(
    CHROME,
    [
      '--headless=new', '--use-angle=metal', '--hide-scrollbars', `--user-data-dir=${join(ordner, 'profil')}`,
      `--window-size=${BREITE},${HOEHE}`, `--force-device-scale-factor=${DICHTE}`, '--virtual-time-budget=8000',
      `--screenshot=${foto}`, `http://127.0.0.1:${server.address().port}/vorlage`,
    ],
    { timeout: 60_000 },
  );
  const info = await sharp(foto).resize(BREITE, HOEHE, { kernel: 'lanczos3' }).jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile('public/img/teilen-2.jpg');
  if (info.size > MAX_BYTES) throw new Error(`Bild zu groß: ${Math.round(info.size / 1024)} KB`);
  console.log(`teilen-2.jpg ${info.width}×${info.height}, ${Math.round(info.size / 1024)} KB`);
} finally {
  server?.close();
  rmSync(ordner, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
