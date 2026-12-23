/**
 * Begrenzung je Anschluss im Arbeitsspeicher: höchstens `max` Aufrufe je Zeitfenster.
 * Ein Neustart setzt die Zähler zurück, das reicht für einen einzelnen Server. Gespeichert
 * wird nichts, die Adressen verschwinden spätestens mit dem Ende ihres Fensters beim Aufräumen.
 */
interface Fenster {
  anzahl: number;
  bis: number;
}

export interface Grenze {
  max: number;
  fensterMs: number;
}

const MINUTE = 60_000;

export const GRENZEN = {
  anfrage: { max: 8, fensterMs: 15 * MINUTE },
  // Vorschläge beim Tippen: etwa zehn Adressen je Fenster, für jede ein Dutzend Aufrufe.
  adresse: { max: 120, fensterMs: 5 * MINUTE },
  code: { max: 10, fensterMs: 15 * MINUTE },
  akzeptieren: { max: 30, fensterMs: 15 * MINUTE },
  ansicht: { max: 120, fensterMs: 5 * MINUTE },
} satisfies Record<string, Grenze>;

const zaehler = new Map<string, Fenster>();
/** Obergrenze gegen Speicherfluten durch viele verschiedene Adressen. */
const MAX_EINTRAEGE = 20_000;
let naechstesAufraeumen = 0;

function raeumeAuf(jetzt: number) {
  for (const [name, f] of zaehler) if (f.bis <= jetzt) zaehler.delete(name);
  naechstesAufraeumen = jetzt + MINUTE;
}

/** Zählt den Aufruf. `0` = erlaubt, sonst Sekunden bis zum nächsten Versuch. */
export function gebremst(art: keyof typeof GRENZEN, anschluss: string, jetzt = Date.now()): number {
  const { max, fensterMs } = GRENZEN[art];
  if (jetzt >= naechstesAufraeumen || zaehler.size >= MAX_EINTRAEGE) raeumeAuf(jetzt);
  if (zaehler.size >= MAX_EINTRAEGE) zaehler.delete(zaehler.keys().next().value as string);

  const name = `${art}|${anschluss}`;
  const f = zaehler.get(name);
  if (!f || f.bis <= jetzt) {
    zaehler.set(name, { anzahl: 1, bis: jetzt + fensterMs });
    return 0;
  }
  if (f.anzahl >= max) return Math.max(1, Math.ceil((f.bis - jetzt) / 1000));
  f.anzahl += 1;
  return 0;
}

/** Nur für Tests. */
export function begrenzungZuruecksetzen(): void {
  zaehler.clear();
  naechstesAufraeumen = 0;
}
