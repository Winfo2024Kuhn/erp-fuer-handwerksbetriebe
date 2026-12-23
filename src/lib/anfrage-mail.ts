/** Die Angaben als fertige E-Mail, falls das Absenden nicht klappt. */
import { ANLIEGEN, MITARBEITER, type AnfrageEingabe } from './anfrage-daten';

/** Manche Mailprogramme öffnen längere Links nicht. */
const MAX_NACHRICHT = 1200;

export function anfrageAlsMail(e: AnfrageEingabe, an: string): string {
  const wahl = (werte: Record<string, string>, text: string) => text.split(',').map((w) => werte[w] ?? '').filter(Boolean).join(', ');
  const zeilen = [
    ['Anliegen', wahl(ANLIEGEN, e.anliegen)],
    ['Gewerk', e.gewerk],
    ['Mitarbeiter', wahl(MITARBEITER, e.mitarbeiter)],
    ['Heutiges Programm', e.programm],
    ['Firma', e.firma],
    ['Name', `${e.vorname} ${e.nachname}`.trim()],
    ['E-Mail', e.email],
    ['Telefon', e.telefon],
    ['Adresse', [e.strasse, `${e.plz} ${e.ort}`.trim()].filter(Boolean).join(', ')],
  ].filter(([, wert]) => wert);
  const text = `${zeilen.map((z) => z.join(': ')).join('\r\n')}\r\n\r\n${e.nachricht.slice(0, MAX_NACHRICHT)}`.trim();
  return `mailto:${an}?subject=${encodeURIComponent(`Anfrage: ${e.firma || 'Handwerkerprogramm'}`)}&body=${encodeURIComponent(text)}`;
}
