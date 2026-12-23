/** Adresssuche: Hausnummer, Antwort von Photon, eigene Route gegen den Nachbau. Photon selbst wird nie gerufen. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import { starteMockPhoton, TREFFER } from '../../e2e/mock-photon.mjs';
import { POST } from '../pages/api/adresse';
import { getippteHausnummer, strassenzeile } from './adresse';
import { begrenzungZuruecksetzen, GRENZEN } from './begrenzung';
import { adressenAus, FEHLER_BIS_PAUSE, PAUSE_MS, photonZuruecksetzen, sucheAdressen } from './photon';

describe('Hausnummer', () => {
  it.each([
    ['Musterstraße 5', '5'],
    ['Musterstr. 12a Würzburg', '12a'],
    ['Musterstraße 5 Würzburg', '5'],
    ['Musterstraße 3-5, 97070', '3-5'],
    ['Musterstraße 97070 Würzburg', ''],
    ['Straße des 17. Juni 135', '135'],
    ['Musterstraße', ''],
  ])('%j → %j', (text, nummer) => expect(getippteHausnummer(text)).toBe(nummer));

  const a = { strasse: 'Musterstraße', hausnummer: '', plz: '97070', ort: 'Würzburg' };
  it('behält die getippte Nummer, wenn der Vorschlag keine hat', () => {
    expect(strassenzeile(a, 'musterstr 7b')).toEqual({ text: 'Musterstraße 7b', hatNummer: true });
    expect(strassenzeile({ ...a, hausnummer: '5' }, 'musterstr 7b').text).toBe('Musterstraße 5');
    expect(strassenzeile(a, 'musterstr')).toEqual({ text: 'Musterstraße', hatNummer: false });
    expect(strassenzeile({ ...a, strasse: 'Straße 12' }, 'Straße 12')).toEqual({ text: 'Straße 12', hatNummer: false });
  });
});

describe('adressenAus', () => {
  it('behält nur Straße, Hausnummer, PLZ und Ort aus DE, AT, CH, ohne Dubletten', () => {
    expect(adressenAus({ features: TREFFER })).toEqual([
      { strasse: 'Musterstraße', hausnummer: '5', plz: '97070', ort: 'Würzburg' },
      { strasse: 'Musterstraße', hausnummer: '', plz: '97080', ort: 'Würzburg' },
      { strasse: 'Musterstraße', hausnummer: '', plz: '1010', ort: 'Wien' },
    ]);
  });
  it.each([null, {}, { features: 'x' }, { features: [null, {}, { properties: { countrycode: 'DE', type: 'street', name: 5, city: {} } }] }])(
    'kommt mit %j zurecht',
    (antwort) => expect(adressenAus(antwort)).toEqual([]),
  );
});

describe('POST /api/adresse', () => {
  let photon: Awaited<ReturnType<typeof starteMockPhoton>>;
  let log: string[] = [];
  beforeAll(async () => void (photon = await starteMockPhoton()));
  afterAll(() => photon.close());
  beforeEach(() => {
    begrenzungZuruecksetzen();
    photonZuruecksetzen();
    photon.aufrufe.length = 0;
    photon.steuerung.modus = 'gut';
    vi.stubEnv('PHOTON_URL', photon.url);
    log = [];
    for (const art of ['log', 'warn', 'error'] as const) vi.spyOn(console, art).mockImplementation((...a) => void log.push(a.join(' ')));
  });

  const ruf = async (suche: string, headers: Record<string, string> = {}) => {
    const url = new URL('https://seite.test/api/adresse');
    const body = new FormData();
    body.set('suche', suche);
    const request = new Request(url, { method: 'POST', body, headers: { origin: url.origin, 'user-agent': 'Testbrowser', cookie: 'a=b', ...headers } });
    const r = (await POST({ request, url, clientAddress: '203.0.113.7' } as unknown as APIContext)) as Response;
    return { status: r.status, body: await r.json(), cache: r.headers.get('cache-control') };
  };

  it('schickt nur den Suchtext weiter, nichts über den Besucher', async () => {
    const r = await ruf('  Musterstr\n 5 ', { 'x-forwarded-for': '203.0.113.7' });
    expect(r).toMatchObject({ status: 200, cache: 'no-store' });
    expect(r.body.vorschlaege).toHaveLength(3);
    expect(photon.aufrufe).toHaveLength(1);
    const { suche, parameter, headers } = photon.aufrufe[0];
    expect(suche).toBe('Musterstr 5');
    expect(parameter).toEqual(['lang', 'lat', 'layer', 'limit', 'lon', 'q']);
    expect(JSON.stringify(headers)).not.toMatch(/203\.0|Testbrowser|a=b|seite\.test|kuhn|@/i);
  });

  it('merkt sich Antworten zehn Minuten', async () => {
    await sucheAdressen('Musterstr', 1000);
    await sucheAdressen('MUSTERSTR', 2000);
    expect(photon.aufrufe).toHaveLength(1);
    await sucheAdressen('Musterstr', 1000 + 10 * 60_000);
    expect(photon.aufrufe).toHaveLength(2);
  });

  it.each(['', 'Mu', '  M  ', 'x'.repeat(121)])('fragt bei %j gar nicht erst', async (suche) => {
    expect(await ruf(suche)).toMatchObject({ status: 200, body: { vorschlaege: [] } });
    expect(photon.aufrufe).toHaveLength(0);
  });

  it('Photon aus: leere Liste, nach einigen Fehlern Pause, kein Suchtext im Log', async () => {
    photon.steuerung.modus = 'fehler';
    for (let i = 0; i < FEHLER_BIS_PAUSE; i++) expect(await sucheAdressen(`Musterweg ${i}`, 1000)).toEqual([]);
    photon.steuerung.modus = 'gut';
    expect(await sucheAdressen('Musterstr', 2000)).toEqual([]);
    expect(photon.aufrufe).toHaveLength(FEHLER_BIS_PAUSE);
    expect(await sucheAdressen('Musterstr', 1000 + PAUSE_MS)).toHaveLength(3);
    expect(log).toHaveLength(1);
    expect(log[0]).not.toMatch(/muster/i);
  });

  it('Photon langsam: nach 2,5 Sekunden geht es ohne Vorschläge weiter', async () => {
    photon.steuerung.modus = 'langsam';
    const start = Date.now();
    expect((await ruf('Musterstr')).body).toEqual({ vorschlaege: [] });
    expect(Date.now() - start).toBeLessThan(4000);
  });

  it('fremde Herkunft 403, zu groß 413, zu oft 429', async () => {
    expect((await ruf('Musterstr', { origin: 'https://boese.test' })).status).toBe(403);
    expect((await ruf('x'.repeat(5000))).status).toBe(413);
    for (let i = 1; i < GRENZEN.adresse.max; i++) await ruf('');
    expect((await ruf('Musterstr')).status).toBe(429);
  });
});
