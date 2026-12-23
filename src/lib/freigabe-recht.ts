/**
 * Rechtstexte und Textstand der Angebotsfreigabe – eine Quelle für Seite
 * und Proxy-Route.
 *
 * Aufträge nehme ich nur von Unternehmern an (§ 14 BGB). Das bestätigt der
 * Kunde im Pflicht-Häkchen selbst („für meinen Betrieb“).
 *
 * Der Stand ist bewusst ein festes Datum und kein Build-Datum: Das ERP
 * speichert zu jeder Freigabe, welche Fassung der Datenschutzerklärung dabei
 * galt. Ändert sich der Text inhaltlich, wird der Stand hier hochgesetzt –
 * und nur hier.
 *
 * ENTWURF: Die Texte sind aus einem bestehenden Verfahren übernommen und auf
 * Einrichtung und Betreuung angepasst. Vor dem ersten echten Angebot rechtlich prüfen lassen.
 *
 * Der Wortlaut von Bestätigung und auslösendem Knopf steht ebenfalls hier,
 * weil die Route ihn selbst an das ERP meldet und nie aus dem Browser
 * übernimmt.
 */

/** Fassung der Datenschutzerklärung (`/datenschutz/`), ISO-Datum. */
export const DATENSCHUTZ_STAND = '2026-12-23';

/** Beschriftung des Knopfs, der die Annahme tatsächlich an das ERP schickt. */
export const KNOPF_TEXT = 'Zahlungspflichtig beauftragen';

/** Beschriftung des Formular-Knopfs, der nur das Code-Fenster öffnet. */
export const WEITER_TEXT = 'Weiter zur Bestätigung';

/**
 * Pflicht-Häkchen, in zwei Teilen, damit die Seite das Dokument fett setzen
 * kann und der gemeldete Text trotzdem Zeichen für Zeichen dem entspricht,
 * was der Kunde angekreuzt hat.
 */
export const BESTAETIGUNG_TEXT_VOR = 'Ich beauftrage ';
export const BESTAETIGUNG_TEXT_NACH = ' verbindlich und zahlungspflichtig für meinen Betrieb.';

/** Vollständiger Wortlaut des Pflicht-Häkchens, z. B. für „Angebot 2026-0123“. */
export const BESTAETIGUNG_TEXT = (dokumentLabel: string): string =>
  `${BESTAETIGUNG_TEXT_VOR}${dokumentLabel}${BESTAETIGUNG_TEXT_NACH}`;

/** Ersatz, wenn der Browser kein Dokument-Label mitschickt. */
export const DOKUMENT_LABEL_ERSATZ = 'dieses Dokument';

/** Längste Dokumentbezeichnung, die die Route an das ERP weitergibt. */
export const DOKUMENT_LABEL_MAX = 160;

/**
 * Dokument-Label aus dem Request – getrimmt, Leerraum zusammengezogen,
 * gekürzt. Leer oder kein Text → Ersatz, damit der gemeldete Satz lesbar bleibt.
 */
export function bereinigeDokumentLabel(roh: unknown): string {
  if (typeof roh !== 'string') return DOKUMENT_LABEL_ERSATZ;
  const label = roh.replace(/\s+/g, ' ').trim().slice(0, DOKUMENT_LABEL_MAX);
  return label.length > 0 ? label : DOKUMENT_LABEL_ERSATZ;
}

/** „2026-10-13“ → „13.10.2026“. Unbrauchbare Werte kommen unverändert zurück. */
export function formatiereStand(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${m[3]}.${m[2]}.${m[1]}`;
}
