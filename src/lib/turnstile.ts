/**
 * Cloudflare Turnstile, Prüfung auf dem Server. Ergänzt Köderfeld, Mindestzeit und Bremse aus
 * spamschutz.ts und begrenzung.ts. Ohne die beiden Schlüssel ist Turnstile aus.
 */
import { turnstileSchluessel } from './umgebung';

export const TURNSTILE_TEXT =
  'Die Sicherheitsprüfung hat nicht geklappt. Bitte senden Sie noch einmal. Hilft das nicht, schreiben Sie mir eine E-Mail oder rufen Sie mich an.';

const PRUEFADRESSE = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ZEITLIMIT_MS = 5000;
/** Cloudflare begrenzt den Nachweis auf 2048 Zeichen. */
const MAX_LAENGE = 2048;
/** Nur diese Fehler sprechen gegen den Nachweis. Alle anderen liegen an Cloudflare oder am Schlüssel. */
const NACHWEIS_UNGUELTIG = ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate'];

export type TurnstileErgebnis =
  | { art: 'ok' | 'aus' }
  | { art: 'abgelehnt'; detail: string }
  /** Cloudflare gibt keine brauchbare Auskunft. Die Anfrage geht durch, sonst ginge eine echte verloren. */
  | { art: 'unklar'; detail: string };

export async function pruefeTurnstile(nachweis: string): Promise<TurnstileErgebnis> {
  const schluessel = turnstileSchluessel();
  if (!schluessel) return { art: 'aus' };
  if (!nachweis) return { art: 'abgelehnt', detail: 'fehlt' };
  if (nachweis.length > MAX_LAENGE) return { art: 'abgelehnt', detail: 'zu_lang' };
  try {
    const antwort = await fetch(PRUEFADRESSE, {
      method: 'POST',
      body: new URLSearchParams({ secret: schluessel.geheim, response: nachweis }),
      redirect: 'error',
      signal: AbortSignal.timeout(ZEITLIMIT_MS),
    });
    const ergebnis = (await antwort.json()) as { success?: unknown; 'error-codes'?: unknown } | null;
    if (ergebnis?.success === true) return { art: 'ok' };
    const codes = Array.isArray(ergebnis?.['error-codes']) ? ergebnis['error-codes'].map(String) : [];
    const detail = codes.join(',') || `status_${antwort.status}`;
    return { art: codes.some((c) => NACHWEIS_UNGUELTIG.includes(c)) ? 'abgelehnt' : 'unklar', detail };
  } catch (e) {
    return { art: 'unklar', detail: e instanceof Error ? e.name : 'Fehler' };
  }
}
