/** Vollständigkeit des Freigabe-Formulars. Reine DOM-Logik, getestet mit happy-dom. */
import { WEITER_TEXT } from './freigabe-recht';

export const MIN_NAME = 2;

export const istNameGueltig = (wert: string | null | undefined): boolean => (wert ?? '').trim().length >= MIN_NAME;

export interface OffenerPunkt {
  feld: HTMLInputElement;
  meldung: string;
}

/**
 * Alles, was noch fehlt, in der Reihenfolge der Seite: offene Varianten (stehen außerhalb des
 * Formulars), Vorname, Nachname, Pflicht-Häkchen.
 */
export function offenePunkte(form: HTMLFormElement, offeneVarianten: HTMLInputElement[] = []): OffenerPunkt[] {
  const punkte = offeneVarianten.map((feld) => ({ feld, meldung: 'Bitte wählen Sie eine Variante.' }));
  const vorname = form.querySelector<HTMLInputElement>('input[name="vorname"]');
  if (vorname && !istNameGueltig(vorname.value)) punkte.push({ feld: vorname, meldung: 'Bitte geben Sie Ihren Vornamen an.' });
  const nachname = form.querySelector<HTMLInputElement>('input[name="nachname"]');
  if (nachname && !istNameGueltig(nachname.value)) punkte.push({ feld: nachname, meldung: 'Bitte geben Sie Ihren Nachnamen an.' });
  for (const box of form.querySelectorAll<HTMLInputElement>('input[type="checkbox"][required]')) {
    if (!box.checked) punkte.push({ feld: box, meldung: 'Bitte bestätigen Sie den Auftrag.' });
  }
  return punkte;
}

/** Beschriftung der Leiste am unteren Rand: führt erst zum offenen Punkt, dann zur Bestätigung. */
export const leistenText = (vollstaendig: boolean): string => (vollstaendig ? WEITER_TEXT : 'Zur Freigabe');
