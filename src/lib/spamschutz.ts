/**
 * Eigener Spamschutz, gilt auch ohne Turnstile (turnstile.ts): ein Feld, das nur Programme ausfüllen, und eine
 * Mindestzeit. Wer zu Unrecht hängen bleibt, bekommt eine ehrliche Meldung statt
 * einer falschen Bestätigung, sonst ginge eine echte Anfrage still verloren.
 */
/**
 * Name des Köderfelds. Bewusst ohne Bezug zu Name, Firma, Kontakt oder Adresse („zusatz“ wäre ein
 * Adresszusatz), damit kein Browser es von selbst ausfüllt und eine echte Anfrage hängen bleibt.
 */
export const KOEDER = 'pruefwert';
/** Feld mit den Millisekunden vom Öffnen der Seite bis zum Absenden. */
export const DAUER = 'dauer';
export const MIN_DAUER_MS = 4000;
/** Feld mit dem Nachweis von Cloudflare Turnstile. */
export const TURNSTILE_FELD = 'cf-turnstile-response';

export type SpamGrund = 'honeypot' | 'zu_schnell';

export const SPAM_TEXT: Record<SpamGrund, string> = {
  honeypot: 'Der Spamschutz hat Ihre Anfrage aufgehalten. Bitte schreiben Sie mir eine E-Mail oder rufen Sie mich an.',
  zu_schnell: 'Das ging zu schnell für den Spamschutz. Bitte senden Sie in ein paar Sekunden noch einmal.',
};

export function pruefeSpam(koeder: string, dauer: string): SpamGrund | null {
  if (koeder.trim() !== '') return 'honeypot';
  const ms = dauer.trim() === '' ? Number.NaN : Number(dauer);
  // Fehlt die Zeit, hat kein Browser mit diesem Formular gesendet.
  return Number.isFinite(ms) && ms >= MIN_DAUER_MS ? null : 'zu_schnell';
}
