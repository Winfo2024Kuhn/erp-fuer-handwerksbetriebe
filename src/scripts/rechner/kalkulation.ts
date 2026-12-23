// Kalkulation des Demo-Tors: feste Grundzeit plus Zeit je Meter, getrennt nach Arbeitsgang.
// Demo-Zahlen. Bei 4 m kommen die Werte des Demo-Auftrags „Zaun und Hoftor, Familie Mustermann“ heraus.

export const STUNDENSATZ = 65;
export const BREITE = { min: 2.5, max: 6, start: 4, schritt: 0.1 } as const;

export const ARBEITSGAENGE = [
  { name: 'Fertigung', grund: 14, jeMeter: 6 },
  { name: 'Montage', grund: 12, jeMeter: 3 },
  { name: 'Planung', grund: 2, jeMeter: 1 },
] as const;

/** Euro */
export const MATERIAL = { grund: 615.4, jeMeter: 650 } as const;

export interface Kalkulation {
  breite: number;
  gaenge: { name: string; stunden: number }[];
  stunden: number;
  arbeitskosten: number;
  material: number;
  summe: number;
}

const runde = (n: number, stellen: number) => Math.round((n + Number.EPSILON) * 10 ** stellen) / 10 ** stellen;

/** Auf ganze 10 cm und in den erlaubten Bereich */
export const rasteEin = (breite: number) => runde(Math.min(BREITE.max, Math.max(BREITE.min, breite)), 1);

export function kalkuliere(eingabe: number): Kalkulation {
  const breite = rasteEin(eingabe);
  const gaenge = ARBEITSGAENGE.map((g) => ({ name: g.name, stunden: runde(g.grund + g.jeMeter * breite, 1) }));
  const stunden = runde(gaenge.reduce((s, g) => s + g.stunden, 0), 1);
  const arbeitskosten = runde(stunden * STUNDENSATZ, 2);
  const material = runde(MATERIAL.grund + MATERIAL.jeMeter * breite, 2);
  return { breite, gaenge, stunden, arbeitskosten, material, summe: runde(arbeitskosten + material, 2) };
}

const zahl = (n: number, min: number, max: number) => n.toLocaleString('de-DE', { minimumFractionDigits: min, maximumFractionDigits: max });
export const alsStunden = (n: number) => `${zahl(n, 0, 1)}\u00a0h`;
export const alsEuro = (n: number) => `${zahl(n, 2, 2)}\u00a0€`;
export const alsMeter = (n: number) => `${zahl(n, 1, 1)}\u00a0m`;
