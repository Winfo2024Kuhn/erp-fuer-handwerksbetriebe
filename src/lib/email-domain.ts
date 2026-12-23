/**
 * Prüft per DNS, ob die Domain einer E-Mail-Adresse überhaupt Mails annimmt.
 *
 * - MX-Einträge vorhanden → nimmt Mails an.
 * - Null-MX (RFC 7505, Ziel „.“) → nimmt ausdrücklich keine Mails an.
 * - Kein MX, aber A/AAAA → nimmt Mails an (implizites MX, RFC 5321 5.1).
 * - Domain gibt es nicht (NXDOMAIN) oder weder MX noch A/AAAA → keine Mails.
 *
 * Alles andere (Zeitüberschreitung, SERVFAIL, Netz weg …) ist „unklar“: die
 * Anfrage geht dann trotzdem durch. Lieber eine Anfrage mit falscher Adresse
 * als ein Kunde, der wegen eines DNS-Aussetzers nicht absenden kann.
 *
 * Keine SMTP-Prüfung am Postfach: Port 25 ist bei vielen Servern gesperrt, große
 * Anbieter sagen ohnehin immer ja, und solche Abfragen landen auf Sperrlisten.
 */
import { promises as dnsPromises } from 'node:dns';
import { domainToASCII } from 'node:url';

export type MailDomainErgebnis = 'mail' | 'keine_mail' | 'unklar';

export interface MailDomainPruefung {
  ergebnis: MailDomainErgebnis;
  /** DNS-Fehlercode bei „unklar“, z. B. "ETIMEOUT". Nie die Domain selbst. */
  fehler?: string;
}

/** Der Teil von `node:dns/promises`, den die Prüfung braucht (für Tests austauschbar). */
export interface DnsAbfrage {
  resolveMx(domain: string): Promise<{ exchange: string; priority: number }[]>;
  resolve4(domain: string): Promise<string[]>;
  resolve6(domain: string): Promise<string[]>;
}

/** Antworten, die eindeutig „gibt es nicht“ bedeuten. */
const GIBT_ES_NICHT = new Set(['ENOTFOUND', 'ENODATA']);

/** Domain aus einer Adresse, kleingeschrieben und als ASCII (Umlaut-Domains). `null` bei Unsinn. */
export function emailDomain(email: unknown): string | null {
  if (typeof email !== 'string') return null;
  const wert = email.trim();
  const at = wert.lastIndexOf('@');
  if (at <= 0) return null;
  return domainNormalisieren(wert.slice(at + 1));
}

export function domainNormalisieren(roh: unknown): string | null {
  if (typeof roh !== 'string') return null;
  const ascii = domainToASCII(roh.trim().toLowerCase().replace(/\.+$/, ''));
  if (!ascii || ascii.length > 253 || !ascii.includes('.')) return null;
  if (!/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(ascii)) return null;
  return ascii;
}

function fehlerCode(e: unknown): string {
  return String((e as { code?: unknown })?.code ?? 'EUNBEKANNT');
}

async function abfragen(domain: string, dns: DnsAbfrage): Promise<MailDomainPruefung> {
  try {
    const mx = await dns.resolveMx(domain);
    if (mx.length > 0) {
      // Node liefert das Null-MX-Ziel „.“ als leeren String.
      const nullMx = mx.every(r => r.exchange === '' || r.exchange === '.');
      return { ergebnis: nullMx ? 'keine_mail' : 'mail' };
    }
  } catch (e) {
    const code = fehlerCode(e);
    if (code === 'ENOTFOUND') return { ergebnis: 'keine_mail' };
    if (code !== 'ENODATA') return { ergebnis: 'unklar', fehler: `mx:${code}` };
  }

  // Kein MX: implizites MX über A/AAAA.
  const [a, aaaa] = await Promise.allSettled([dns.resolve4(domain), dns.resolve6(domain)]);
  const hatAdresse = (r: PromiseSettledResult<string[]>) => r.status === 'fulfilled' && r.value.length > 0;
  if (hatAdresse(a) || hatAdresse(aaaa)) return { ergebnis: 'mail' };
  const eindeutigLeer = (r: PromiseSettledResult<string[]>) =>
    r.status === 'fulfilled' || GIBT_ES_NICHT.has(fehlerCode(r.reason));
  if (eindeutigLeer(a) && eindeutigLeer(aaaa)) return { ergebnis: 'keine_mail' };
  const grund = [a, aaaa].find(r => r.status === 'rejected') as PromiseRejectedResult;
  return { ergebnis: 'unklar', fehler: `a:${fehlerCode(grund.reason)}` };
}

export interface PrueferOptionen {
  dns?: DnsAbfrage;
  /** Gesamtzeit für alle Abfragen zusammen. */
  timeoutMs?: number;
  /** Wie lange eindeutige Antworten pro Domain gemerkt werden. */
  cacheMs?: number;
  cacheMax?: number;
  now?: () => number;
}

export function mailDomainPruefer(optionen: PrueferOptionen = {}) {
  const timeoutMs = optionen.timeoutMs ?? 2000;
  const cacheMs = optionen.cacheMs ?? 30 * 60_000;
  const cacheMax = optionen.cacheMax ?? 2000;
  const now = optionen.now ?? Date.now;
  const dns = optionen.dns ?? new dnsPromises.Resolver({ timeout: timeoutMs, tries: 1 });
  const cache = new Map<string, { ergebnis: MailDomainErgebnis; bis: number }>();

  return async function pruefen(domain: string): Promise<MailDomainPruefung> {
    const treffer = cache.get(domain);
    if (treffer && treffer.bis > now()) return { ergebnis: treffer.ergebnis };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const zeitum = new Promise<MailDomainPruefung>(resolve => {
      timer = setTimeout(() => resolve({ ergebnis: 'unklar', fehler: 'ETIMEOUT' }), timeoutMs);
    });
    const erg = await Promise.race([
      abfragen(domain, dns).catch(e => ({ ergebnis: 'unklar' as const, fehler: fehlerCode(e) })),
      zeitum,
    ]);
    clearTimeout(timer);

    // Nur eindeutige Antworten merken; „unklar“ beim nächsten Mal neu fragen.
    if (erg.ergebnis !== 'unklar') {
      if (cache.size >= cacheMax) cache.clear();
      cache.set(domain, { ergebnis: erg.ergebnis, bis: now() + cacheMs });
    }
    return erg;
  };
}

/** Gemeinsame Instanz für Formular-Endpunkt und Anfrage-Route (teilen sich den Cache). */
export const mailDomainPruefen = mailDomainPruefer();
