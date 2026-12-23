// Rechnet für die Wischreihe, ohne Browser prüfbar. Alle Angaben in px, `lagen` = Abstand jedes Felds vom ersten.

const klemme = (v: number, von: number, bis: number) => Math.min(bis, Math.max(von, v));
/** So weit darf eine Lage danebenliegen und gilt trotzdem als erreicht (halbe Pixel, Einrasten) */
const SPIEL = 8;

/** Welches Feld gerade vorn liegt. Am Anschlag gilt das letzte, auch wenn es nicht bis an den Rand kommt. */
export function aktivesFeld(stand: number, lagen: number[], anschlag: number): number {
  if (anschlag > 0 && stand >= anschlag - 1) return lagen.length - 1;
  let naechstes = 0;
  lagen.forEach((l, i) => {
    if (Math.abs(l - stand) < Math.abs(lagen[naechstes] - stand)) naechstes = i;
  });
  return naechstes;
}

/** Wohin „Weiter“ und „Zurück“ fahren */
export function naechsteLage(stand: number, lagen: number[], anschlag: number, richtung: 1 | -1): number {
  const ziel = richtung === 1 ? lagen.find((l) => l > stand + SPIEL) : lagen.findLast((l) => l < stand - SPIEL);
  return klemme(ziel ?? (richtung === 1 ? anschlag : 0), 0, anschlag);
}

/** Block auf der Schiene: Breite in Prozent der Schiene, Versatz in Prozent der eigenen Breite */
export function blockLage(stand: number, sicht: number, gesamt: number): { breite: number; versatz: number } {
  if (gesamt <= sicht || sicht <= 0) return { breite: 100, versatz: 0 };
  const breite = (sicht / gesamt) * 100;
  return { breite, versatz: klemme(stand / (gesamt - sicht), 0, 1) * ((100 - breite) / breite) * 100 };
}
