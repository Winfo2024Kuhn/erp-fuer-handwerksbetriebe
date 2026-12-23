/**
 * Aufteilung des Anfrageformulars. Jedes Feld steht in genau einem Schritt.
 * Firma, Name, E-Mail und Telefon stehen zusammen: Safari füllt nur sichtbare Felder automatisch aus.
 */
import type { Feldfehler, Feldname } from './anfrage-daten';

export const SCHRITTE = [
  { titel: 'Worum geht es?', felder: ['anliegen'] },
  { titel: 'Ihr Betrieb', felder: ['gewerk', 'mitarbeiter'] },
  { titel: 'So arbeiten Sie heute', felder: ['programm', 'nachricht'] },
  { titel: 'Ihre Kontaktdaten', felder: ['firma', 'vorname', 'nachname', 'email', 'telefon'] },
  { titel: 'Ihre Adresse', felder: ['strasse', 'plz', 'ort', 'datenschutz'] },
] as const satisfies readonly { titel: string; felder: readonly Feldname[] }[];

export const schrittVon = (name: Feldname): number => SCHRITTE.findIndex((s) => (s.felder as readonly Feldname[]).includes(name));

/** Nur die Fehler, die zu einem Schritt gehören. */
export const fehlerImSchritt = (fehler: Feldfehler, schritt: number): Feldfehler =>
  Object.fromEntries(Object.entries(fehler).filter(([name]) => schrittVon(name as Feldname) === schritt));

/** Erster Schritt mit einem Fehler, sonst der letzte. */
export function ersterOffenerSchritt(fehler: Feldfehler): number {
  const offen = SCHRITTE.findIndex((_, i) => Object.keys(fehlerImSchritt(fehler, i)).length > 0);
  return offen < 0 ? SCHRITTE.length - 1 : offen;
}
