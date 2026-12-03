// Erzeugt die Bildschirmfotos in public/img aus den Originalen im ERP-Repo (Demo-Daten).
// Aufruf: npm run bilder [Pfad zu ERP-System-fuer-Handwerksbetriebe/assets]
//
// PC: Originale sind 2880 × 1800 (1440 × 900 bei 2-facher Auflösung).
//   <name>.webp       2880 breit, verlustfrei, für Retina-Bildschirme
//   <name>-1280.webp  1280 breit, fast verlustfrei, für Handys und normale Bildschirme
// Handy: die drei Ansichten in screenshots/mobil.png, je 585 × 1266, verlustfrei in Originalgröße.
// Video-Standbild: erstes Bild von video/rundgang-mobil.mp4 in voller Größe (braucht ffmpeg).
//
// Verlustfreies WebP ist bei Bildschirmfotos kleiner als man denkt: flache Flächen und Text
// lassen sich gut packen, und es gibt keine verwaschenen Kanten an Schrift.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const quelle = resolve(process.argv[2] ?? '../ERP-System-fuer-Handwerksbetriebe/assets');
const ziel = new URL('./public/img/', import.meta.url).pathname;

if (!existsSync(join(quelle, 'screenshots'))) {
  console.error(`Keine Originale gefunden unter ${quelle}/screenshots`);
  process.exit(1);
}

const verlustfrei = { lossless: true, effort: 6 };
const fastVerlustfrei = { nearLossless: true, quality: 60, effort: 6 };

const pc = ['projekt-nachkalkulation', 'dokumenteditor', 'erfolgsanalyse'];
for (const name of pc) {
  const src = join(quelle, 'screenshots', `${name}.png`);
  await sharp(src).webp(verlustfrei).toFile(join(ziel, `${name}.webp`));
  await sharp(src).resize({ width: 1280, kernel: 'lanczos3' }).webp(fastVerlustfrei).toFile(join(ziel, `${name}-1280.webp`));
}

// Ausschnitte aus mobil.png: drei Handy-Ansichten nebeneinander, 60 px Abstand.
const handy = { 'handy-2': 675, 'handy-3': 1320 };
for (const [name, left] of Object.entries(handy)) {
  await sharp(join(quelle, 'screenshots', 'mobil.png'))
    .extract({ left, top: 30, width: 585, height: 1266 })
    .webp(verlustfrei)
    .toFile(join(ziel, `${name}.webp`));
}

const tmp = mkdtempSync(join(tmpdir(), 'bilder-'));
try {
  const frame = join(tmp, 'poster.png');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(quelle, 'video', 'rundgang-mobil.mp4'), '-frames:v', '1', frame]);
  await sharp(frame).webp({ quality: 90, smartSubsample: true, effort: 6 }).toFile(join(ziel, 'rundgang-mobil-poster.webp'));
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log(`Bilder aus ${quelle} nach public/img geschrieben.`);
