/** Eine Adresse aus der Vorschlagsliste und wie sie ins Formular kommt. Für Browser und Server. */
export interface Adresse {
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
}

export const SUCHE_MIN = 3;
export const SUCHE_MAX = 120;

/** Hausnummer im getippten Text, z. B. „5“, „12 a“ oder „3-5“. Postleitzahlen und „17. Juni“ zählen nicht. */
export function getippteHausnummer(text: string): string {
  return /(?:^|\s)(\d{1,3}(?:\s?[a-z])?(?:\s?[-/]\s?\d{1,3}(?:\s?[a-z])?)?)(?=[\s,]|$)/i.exec(text)?.[1] ?? '';
}

/** Straße mit Hausnummer. Kennt der Vorschlag keine, bleibt die getippte Nummer stehen. */
export function strassenzeile(a: Adresse, getippt: string): { text: string; hatNummer: boolean } {
  let nummer = a.hausnummer;
  if (!nummer) {
    const eigene = getippteHausnummer(getippt);
    // „Straße 12“ heißt schon so, die Zahl ist dann keine Hausnummer.
    if (!a.strasse.split(/\s+/).includes(eigene)) nummer = eigene;
  }
  return { text: nummer ? `${a.strasse} ${nummer}` : a.strasse, hatNummer: nummer !== '' };
}
