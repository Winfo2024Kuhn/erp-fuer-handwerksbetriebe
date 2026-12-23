/**
 * Adressvorschläge von Photon (offene OpenStreetMap-Daten). Nur auf dem Server: Der Browser fragt
 * allein die eigene Route. Nach draußen geht nur der Suchtext, nichts über den Besucher.
 * Ist Photon langsam oder weg, gibt es keine Vorschläge, das Formular geht trotzdem.
 */
import type { Adresse } from './adresse';
import { photonUrl } from './umgebung';

const ZEITLIMIT_MS = 2500;
const LAENDER = ['DE', 'AT', 'CH'];
const MAX_VORSCHLAEGE = 6;
/** Treffer in der Nähe von Würzburg stehen bei gleichem Namen weiter oben. */
const NAEHE = { lat: '49.79', lon: '9.95' };

const MERKEN_MS = 10 * 60_000;
const MERKEN_MAX = 300;
const gemerkt = new Map<string, { bis: number; adressen: Adresse[] }>();

/** Nach mehreren Fehlern hintereinander kurz Ruhe geben, statt bei jedem Buchstaben zu warten. */
export const FEHLER_BIS_PAUSE = 3;
export const PAUSE_MS = 30_000;
let fehlerInFolge = 0;
let pauseBis = 0;

const text = (wert: unknown): string =>
  typeof wert === 'string' ? wert.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, 100) : '';

/** Macht aus der Antwort reine Adressen. Alles andere (Koordinaten, Namen von Geschäften) fällt weg. */
export function adressenAus(antwort: unknown): Adresse[] {
  const treffer = (antwort as { features?: unknown } | null)?.features;
  if (!Array.isArray(treffer)) return [];
  const adressen = new Map<string, Adresse>();
  for (const t of treffer) {
    const p = (t as { properties?: Record<string, unknown> } | null)?.properties;
    if (!p || !LAENDER.includes(text(p.countrycode).toUpperCase())) continue;
    const nurStrasse = p.type === 'street';
    const strasse = text(nurStrasse ? p.name : p.street);
    const ort = text(p.city);
    if (!strasse || !ort) continue;
    const plz = text(p.postcode);
    const a = { strasse, hausnummer: nurStrasse ? '' : text(p.housenumber), plz: /^\d{4,5}$/.test(plz) ? plz : '', ort };
    const schluessel = Object.values(a).join('|').toLowerCase();
    if (!adressen.has(schluessel)) adressen.set(schluessel, a);
  }
  return [...adressen.values()].slice(0, MAX_VORSCHLAEGE);
}

export async function sucheAdressen(suche: string, jetzt = Date.now()): Promise<Adresse[]> {
  const schluessel = suche.toLowerCase();
  for (const [name, eintrag] of gemerkt) if (eintrag.bis <= jetzt) gemerkt.delete(name);
  const bekannt = gemerkt.get(schluessel);
  if (bekannt) return bekannt.adressen;
  if (jetzt < pauseBis) return [];

  let adressen: Adresse[];
  try {
    const url = new URL(photonUrl());
    url.search = new URLSearchParams([
      ['q', suche],
      ['lang', 'de'],
      ['limit', '12'],
      ['layer', 'house'],
      ['layer', 'street'],
      ...Object.entries(NAEHE),
    ]).toString();
    const antwort = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'Adressfeld/1.0' },
      redirect: 'error',
      signal: AbortSignal.timeout(ZEITLIMIT_MS),
    });
    if (!antwort.ok) throw new Error('Status');
    adressen = adressenAus(await antwort.json());
  } catch (e) {
    fehlerInFolge += 1;
    if (fehlerInFolge >= FEHLER_BIS_PAUSE) {
      fehlerInFolge = 0;
      pauseBis = jetzt + PAUSE_MS;
      // Nur die Art des Fehlers. Die Meldung selbst könnte die Adresse mit dem Suchtext enthalten.
      console.warn(`[adresse] Photon antwortet nicht (${e instanceof Error ? e.name : 'Fehler'}), Pause ${PAUSE_MS / 1000} s`);
    }
    return [];
  }
  fehlerInFolge = 0;
  if (gemerkt.size >= MERKEN_MAX) gemerkt.delete(gemerkt.keys().next().value as string);
  gemerkt.set(schluessel, { bis: jetzt + MERKEN_MS, adressen });
  return adressen;
}

/** Nur für Tests. */
export function photonZuruecksetzen(): void {
  gemerkt.clear();
  fehlerInFolge = 0;
  pauseBis = 0;
}
