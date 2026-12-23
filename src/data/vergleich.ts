// Wann sich die Einrichtung gegenüber Cloud-Software bezahlt macht. Cloud-Preise: Mittelwert aus HERO OS, plancraft Pro
// (+ Plantafel) und Craftnote Büro Plus (+ Zeit-Modul), Listenpreise netto bei Jahresvertrag, Stand November 2026.
export const stundensatz = 80;
export const einrichtung = stundensatz * 8 * 5;
export const euro = (n: number) => `${n.toLocaleString('de-DE')}\u00a0€`;
export const rechnung = [
  { leute: 3, buero: 1, draussen: 2, monat: 150 },
  { leute: 6, buero: 2, draussen: 4, monat: 220 },
  { leute: 12, buero: 3, draussen: 9, monat: 360 },
].map((r) => ({ ...r, monate: Math.ceil(einrichtung / r.monat), gespart: r.monat * 60 - einrichtung }));
export const beispiel = rechnung[1];
