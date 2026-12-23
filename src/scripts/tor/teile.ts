// Aufbau des Hoftors in Metern. Eine Quelle für die Zeichnung (SVG) und das Tor in three.js.
// Ein Flügel hängt bei x = 0 am Pfosten und reicht bis x = breite. y = 0 ist der Boden.

export type Art = 'rahmen' | 'stab' | 'blech' | 'band' | 'schloss' | 'griff';

export interface Teil {
  art: Art;
  x: number;
  y: number;
  b: number;
  h: number;
  /** Tiefe des Profils */
  t: number;
}

export interface Tormass {
  /** Breite eines Flügels */
  fluegel: number;
  /** Höhe der Pfosten */
  hoehe: number;
}

export type Format = 'breit' | 'hoch';

export const FORMATE: Record<Format, Tormass> = {
  breit: { fluegel: 2.0, hoehe: 1.9 },
  hoch: { fluegel: 1.15, hoehe: 2.75 },
};

export const PFOSTEN = 0.12;
const LUFT_BAND = 0.045;
const LUFT_MITTE = 0.02;
const LUFT_BODEN = 0.07;
const ROHR = 0.06;
const STAB = 0.022;
/** Lichter Abstand zwischen den Füllstäben höchstens 12 cm */
const LICHT_MAX = 0.12;

export const lichteBreite = (m: Tormass) => 2 * (m.fluegel + LUFT_BAND) + LUFT_MITTE;
export const gesamtBreite = (m: Tormass) => lichteBreite(m) + 2 * PFOSTEN;
/** Abstand der Bandachse von der Tormitte */
export const bandAchse = (m: Tormass) => lichteBreite(m) / 2 - LUFT_BAND;

/** Anzahl Füllstäbe für ein lichtes Feld */
export const stabAnzahl = (feld: number) => Math.max(1, Math.ceil((feld - LICHT_MAX) / (STAB + LICHT_MAX)));

export function fluegelTeile({ fluegel: b, hoehe }: Tormass, mitSchloss = true): Teil[] {
  const unten = LUFT_BODEN;
  const oben = hoehe - 0.1;
  const mitte = unten + (oben - unten) * 0.34;
  const gurt = oben - 0.2;
  const teile: Teil[] = [];
  const profil = (x: number, y: number, breite: number, h: number) => teile.push({ art: 'rahmen', x, y, b: breite, h, t: 0.05 });

  teile.push({ art: 'blech', x: ROHR, y: unten + ROHR, b: b - 2 * ROHR, h: mitte - unten - ROHR, t: 0.012 });
  profil(0, unten, ROHR, oben - unten);
  profil(b - ROHR, unten, ROHR, oben - unten);
  profil(ROHR, unten, b - 2 * ROHR, ROHR);
  profil(ROHR, mitte, b - 2 * ROHR, 0.045);
  profil(ROHR, gurt, b - 2 * ROHR, 0.035);
  profil(ROHR, oben - ROHR, b - 2 * ROHR, ROHR);

  const feld = b - 2 * ROHR;
  const n = stabAnzahl(feld);
  const luecke = (feld - n * STAB) / (n + 1);
  for (let i = 0; i < n; i++) {
    teile.push({ art: 'stab', x: ROHR + luecke + i * (luecke + STAB), y: mitte + 0.045, b: STAB, h: oben - ROHR - mitte - 0.045, t: STAB });
  }

  for (const y of [unten + 0.14, oben - 0.3]) teile.push({ art: 'band', x: -LUFT_BAND, y, b: LUFT_BAND + 0.03, h: 0.13, t: 0.045 });
  if (mitSchloss) {
    const y = mitte + 0.2;
    teile.push({ art: 'schloss', x: b - ROHR - 0.012, y, b: ROHR + 0.012, h: 0.24, t: 0.066 });
    teile.push({ art: 'griff', x: b - 0.15, y: y + 0.15, b: 0.13, h: 0.02, t: 0.02 });
  }
  return teile;
}
