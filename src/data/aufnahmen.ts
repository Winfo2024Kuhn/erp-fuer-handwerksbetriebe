// Bildschirmfotos aus dem Programm. Die Liste schreibt scripts/aufnahmen/bilder.mjs, nicht von Hand ändern.
import { url } from '../site';
import liste from './aufnahmen.json';

export type Name = keyof typeof liste;

/** Filme aus scripts/aufnahmen/: Pfad ohne Breite und Format, die Breiten und das Standbild. Siehe src/scripts/video.ts */
export const filme = {
  handy: { 'data-quelle': url('img/programm/rundgang'), 'data-breiten': '300,480,780,1170', poster: url('img/programm/rundgang-1170.webp'), width: 1170, height: 2532 },
  angebot: { 'data-quelle': url('img/programm/angebot-film'), 'data-breiten': '720,1080,1600,2160', width: 2880, height: 1800 },
};

export function aufnahme(name: Name) {
  const { breite, hoehe, breiten } = liste[name];
  const datei = (b: number) => url(`img/programm/${name}-${b}.webp`);
  return {
    breite,
    hoehe,
    src: datei(breiten.at(-2) ?? breite),
    srcset: breiten.map((b) => `${datei(b)} ${b}w`).join(', '),
  };
}
