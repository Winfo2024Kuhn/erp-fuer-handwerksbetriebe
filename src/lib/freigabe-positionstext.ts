/**
 * Welcher Text eine Position auf dem Bildschirm trägt.
 *
 * Der Kunde liest die Beschreibung – dieselbe Quelle, die auch das PDF druckt
 * (`RechnungPdfService.addServiceRow`). Das Feld `bezeichnung` ist der interne
 * Kurztext, mit dem der Bediener die Position im Editor wiederfindet
 * („Einrichtung Tag 1 intern“); der steht seit der Umstellung des PDF-Exports auf
 * keinem Kundendokument mehr und darf deshalb auch hier nicht die Regel sein.
 *
 * Notnagel wie im PDF: Ohne Beschreibung springt der Kurztext ein. Lieber die
 * Innensicht auf dem Bildschirm als eine namenlose Position mit Preis. Neue
 * Positionen aus dem Artikelstamm kommen genau so an – Preis gepflegt,
 * Beschreibung noch nicht.
 */
import { sanitizeBeschreibungHtml, hatSichtbarenText } from './sanitize-html';
import type { FreigabePosition } from './freigabe-positionen';

/** Letzte Stufe, wenn weder Beschreibung noch Kurztext vorliegen. */
export const POSITION_OHNE_TEXT = 'Position ohne Beschreibung';

export type PositionsText =
  /** Sanitisiertes HTML aus dem Rich-Text-Editor, per `set:html` auszugeben. */
  | { art: 'html'; html: string }
  /** Interner Kurztext als Ersatz – reiner Text, kein `set:html`. */
  | { art: 'kurztext'; text: string }
  /** Weder noch: neutraler Platzhalter statt einer leeren Zeile. */
  | { art: 'platzhalter'; text: string };

export function positionsText(
  position: Pick<FreigabePosition, 'bezeichnung' | 'beschreibungHtml'>,
): PositionsText {
  const html = sanitizeBeschreibungHtml(position.beschreibungHtml);
  if (hatSichtbarenText(html)) return { art: 'html', html };

  const kurztext = position.bezeichnung?.trim();
  if (kurztext) return { art: 'kurztext', text: kurztext };

  return { art: 'platzhalter', text: POSITION_OHNE_TEXT };
}
