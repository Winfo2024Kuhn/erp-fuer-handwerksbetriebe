// Rechtecke des Tors, das sich breiter ziehen lässt (in cm, y nach unten).
import { PFOSTEN, fluegelTeile, lichteBreite, type Tormass } from '../tor/teile';
import { BREITE } from './kalkulation';

export const FELD = { b: (BREITE.max + 2 * PFOSTEN) * 100, h: 160 };
const HOEHE = 1.6;

export interface Rechteck {
  k: string;
  x: number;
  y: number;
  b: number;
  h: number;
}

export function torRechtecke(breite: number): Rechteck[] {
  // Luft an Bändern und Mitte abziehen, dann bleibt die Flügelbreite
  const luft = lichteBreite({ fluegel: 0, hoehe: HOEHE });
  const mass: Tormass = { fluegel: (breite - luft) / 2, hoehe: HOEHE };
  const re: Rechteck[] = [];
  const lege = (k: string, x: number, y: number, b: number, h: number) => re.push({ k, x: x * 100, y: (HOEHE - y - h) * 100, b: b * 100, h: h * 100 });
  const achse = (breite - 2 * mass.fluegel - (luft - 2 * 0.045)) / 2;
  for (const t of fluegelTeile(mass)) lege(t.art, PFOSTEN + achse + t.x, t.y, t.b, t.h);
  for (const t of fluegelTeile(mass, false)) lege(t.art, PFOSTEN + breite - achse - t.x - t.b, t.y, t.b, t.h);
  lege('pfosten', 0, 0, PFOSTEN, HOEHE);
  lege('pfosten', PFOSTEN + breite, 0, PFOSTEN, HOEHE);
  return re;
}

/** Mitte des rechten Pfostens als Anteil der Feldbreite */
export const griffAnteil = (breite: number) => ((breite + 1.5 * PFOSTEN) * 100) / FELD.b;
export const breiteAusAnteil = (anteil: number) => (anteil * FELD.b) / 100 - 1.5 * PFOSTEN;
/** Buchstabenbreite der Überschrift in Prozent */
export const schriftBreite = (breite: number) => 62 + (63 * (breite - BREITE.min)) / (BREITE.max - BREITE.min);
