// Baut aus Bildschirmfotos einen Film in mehreren Breiten, je als AV1 und H.264.
//
// Browser verkleinern Filme ohne Glättung, ein zu großer Film sieht deshalb ausgefranst aus.
// src/scripts/video.ts nimmt die Breite, die zum Bildschirm passt. Braucht ffmpeg im PATH.
import { execFileSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { ZIEL } from './demo.mjs';

export const fps = 30;

const FARBE = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv'];
const FORMATE = {
  'av1.mp4': ['-c:v', 'libsvtav1', '-preset', '4', '-crf', '24', '-g', '300', '-svtav1-params', 'scm=1:tune=0'],
  'h264.mp4': ['-c:v', 'libx264', '-profile:v', 'high', '-preset', 'veryslow', '-crf', '17', '-tune', 'animation'],
};

/** bilder: { data: PNG als Base64, dauer in Sekunden }. Auf Wunsch wird das erste Bild zum Standbild, verlustfrei. */
export async function baueFilm(name, bilder, breiten, { standbild = false } = {}) {
  const tmp = mkdtempSync(join(tmpdir(), `film-${name}-`));
  try {
    mkdirSync(ZIEL, { recursive: true });
    // Jedes Foto so oft in die Bildfolge, wie seine Dauer verlangt (als Hardlink)
    let nr = 0;
    let zeit = 0;
    bilder.forEach((b, i) => {
      const original = join(tmp, `bild-${String(i).padStart(4, '0')}.png`);
      writeFileSync(original, Buffer.from(b.data, 'base64'));
      const bis = Math.round((zeit += b.dauer) * fps);
      while (nr < bis) linkSync(original, join(tmp, `${String(nr++).padStart(5, '0')}.png`));
    });

    const erstes = sharp(join(tmp, 'bild-0000.png'));
    const { width, height } = await erstes.metadata();
    if (standbild) await erstes.webp({ lossless: true, effort: 6 }).toFile(join(ZIEL, `${name}-${width}.webp`));

    for (const breite of breiten) {
      // Gerade Höhe, sonst nimmt der Kodierer das Bild nicht an
      const hoehe = Math.round((breite * height) / width / 2) * 2;
      for (const [endung, werte] of Object.entries(FORMATE)) {
        const ziel = join(ZIEL, `${name}-${breite}.${endung}`);
        const filter = `scale=${breite}:${hoehe}:flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p`;
        const eingang = ['-v', 'error', '-y', '-framerate', String(fps), '-i', join(tmp, '%05d.png'), '-vf', filter];
        execFileSync('ffmpeg', [...eingang, ...werte, ...FARBE, '-movflags', '+faststart', '-an', ziel], { stdio: ['ignore', 'inherit', 'ignore'] });
        console.log(`${name}-${breite}.${endung}`, `${Math.round(statSync(ziel).size / 1024)} KB`);
      }
    }
    console.log(`${name}: ${bilder.length} Bilder, ${zeit.toFixed(1)} s`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
