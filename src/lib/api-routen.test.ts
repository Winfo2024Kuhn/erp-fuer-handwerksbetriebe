/** API-Routen gegen den ERP-Nachbau aus e2e/: echter HTTP-Weg zum ERP, nur Astro ist weggelassen. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import { uuidFuer } from '../../e2e/mock-daten.mjs';
import { starteMockErp } from '../../e2e/mock-erp.mjs';
import { POST as anfragePost } from '../pages/api/anfrage';
import { POST as akzeptierenPost } from '../pages/api/freigabe/[uuid]/akzeptieren';
import { POST as codePost } from '../pages/api/freigabe/[uuid]/code';
import { GET as pdfGet } from '../pages/api/freigabe/[uuid]/pdf';
import { begrenzungZuruecksetzen } from './begrenzung';
import { ladeFreigabe } from './freigabe-laden';
import { BESTAETIGUNG_TEXT, DATENSCHUTZ_STAND, KNOPF_TEXT } from './freigabe-recht';
import { KOEDER } from './spamschutz';

vi.mock('./email-domain', async (original) => ({
  ...(await original<typeof import('./email-domain')>()),
  mailDomainPruefen: async (domain: string) => ({ ergebnis: domain === 'keine-mail.example' ? 'keine_mail' : 'unklar' }),
}));

let mock: Awaited<ReturnType<typeof starteMockErp>>;
let log: string[] = [];
let nr = 100;
const frisch = (fall: string) => uuidFuer(fall, nr++);

beforeAll(async () => {
  mock = await starteMockErp({ schluessel: 'test-schluessel' });
});
afterAll(() => mock.close());
beforeEach(() => {
  begrenzungZuruecksetzen();
  vi.stubEnv('ERP_BASE_URL', `${mock.url}/`);
  vi.stubEnv('ERP_INTERNAL_API_KEY', 'test-schluessel');
  log = [];
  for (const art of ['log', 'warn', 'error'] as const) vi.spyOn(console, art).mockImplementation((...a) => void log.push(a.join(' ')));
});

function kontext(felder: Record<string, string | string[]> | null, extra: { uuid?: string; headers?: Record<string, string>; ip?: string } = {}) {
  const url = new URL('https://seite.test/api');
  const body = new FormData();
  for (const [name, wert] of Object.entries(felder ?? {})) for (const w of [wert].flat()) body.append(name, w);
  const request = new Request(url, { method: 'POST', body, headers: { origin: url.origin, 'user-agent': 'Testbrowser', ...extra.headers } });
  return { request, url, params: { uuid: extra.uuid }, clientAddress: extra.ip ?? '203.0.113.7' } as unknown as APIContext;
}
const ruf = async (route: typeof anfragePost, c: APIContext) => {
  const antwort = (await route(c)) as Response;
  return { status: antwort.status, body: await antwort.json(), headers: antwort.headers };
};

const ANFRAGE = {
  anliegen: ['einrichtung', 'betreuung'], gewerk: 'Metallbau', mitarbeiter: '2-5', programm: '', nachricht: 'Bitte um Rückruf.',
  vorname: 'Max', nachname: 'Mustermann', firma: 'Mustermann Metallbau', email: 'max.mustermann@example.com',
  telefon: '', strasse: 'Musterstraße 5', plz: '97070', ort: 'Würzburg', datenschutz: 'ja', [KOEDER]: '', dauer: '30000',
};

describe('POST /api/anfrage', () => {
  it('legt die Anfrage im ERP an, mit Schlüssel, Code und echter Adresse', async () => {
    const vorher = mock.anfragen.length;
    const r = await ruf(anfragePost, kontext(ANFRAGE, { headers: { 'cf-connecting-ip': '6.6.6.6' } }));
    expect(r).toMatchObject({ status: 201, body: { success: true } });
    expect(mock.anfragen).toHaveLength(vorher + 1);
    const { code, daten } = mock.anfragen.at(-1)!;
    expect(code).toMatch(/^[a-z0-9]{6}$/);
    expect(daten).toMatchObject({ rechnungsAnschrift: 'Musterstraße 5, 97070 Würzburg', serviceTyp: 'Einrichtung, Betreuung', kundenart: 'FIRMA', consentIp: '203.0.113.7', datenschutzVersion: DATENSCHUTZ_STAND });
  });

  it('schreibt keine persönlichen Angaben ins Log', async () => {
    await ruf(anfragePost, kontext(ANFRAGE));
    await ruf(anfragePost, kontext({ ...ANFRAGE, email: 'kaputt-mustermann' }));
    expect(log).toHaveLength(2);
    expect(log.join('\n')).not.toMatch(/Musterstraße|mustermann|Max|Rückruf|203\.0/i);
  });

  it.each([
    [{ [KOEDER]: 'x' }, 422],
    [{ dauer: '100' }, 422],
    [{ vorname: '' }, 400],
    [{ email: 'max@keine-mail.example' }, 400],
  ])('lehnt %j mit %i ab, ohne das ERP zu rufen', async (abweichung, status) => {
    const vorher = mock.anfragen.length;
    expect((await ruf(anfragePost, kontext({ ...ANFRAGE, ...abweichung }))).status).toBe(status);
    expect(mock.anfragen).toHaveLength(vorher);
  });

  it('mit Turnstile-Schlüsseln: ohne Nachweis 403, das ERP bleibt außen vor', async () => {
    vi.stubEnv('TURNSTILE_SITE_KEY', 'oeffentlich');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'geheim');
    const vorher = mock.anfragen.length;
    expect((await ruf(anfragePost, kontext(ANFRAGE))).status).toBe(403);
    expect(mock.anfragen).toHaveLength(vorher);
    vi.stubEnv('TURNSTILE_SITE_KEY', '');
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
  });

  it('zeigt Feldfehler des ERP am eigenen Feld', async () => {
    await fetch(`${mock.url}/__mock/anfragen`, {
      method: 'POST',
      body: JSON.stringify({ naechsteAntwort: { status: 400, body: { success: false, message: 'x', felder: ['firmenname'] } } }),
    });
    expect((await ruf(anfragePost, kontext(ANFRAGE))).body.felder).toHaveProperty('firma');
  });

  it.each([
    ['falscher Schlüssel', { ERP_INTERNAL_API_KEY: 'falsch' }],
    ['ERP aus', { ERP_BASE_URL: 'http://127.0.0.1:1' }],
    ['nicht eingerichtet', { ERP_BASE_URL: '' }],
  ])('%s: 502 mit Fehlercode, ohne Technik nach außen', async (_, env) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const r = await ruf(anfragePost, kontext(ANFRAGE));
    expect(r.status).toBe(502);
    expect(Object.keys(r.body).sort()).toEqual(['fehlercode', 'message', 'success']);
    expect(JSON.stringify(r.body)).not.toMatch(/autorisiert|127\.0|ECONN|ERP/);
  });

  it('bremst je Anschluss und nennt die Wartezeit', async () => {
    for (let i = 0; i < 8; i++) await ruf(anfragePost, kontext(ANFRAGE));
    const r = await ruf(anfragePost, kontext(ANFRAGE));
    expect(r.status).toBe(429);
    expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0);
    expect((await ruf(anfragePost, kontext(ANFRAGE, { ip: '203.0.113.8' }))).status).toBe(201);
  });

  it('fremde Herkunft: 403', async () => {
    expect((await ruf(anfragePost, kontext(ANFRAGE, { headers: { origin: 'https://boese.test' } }))).status).toBe(403);
  });
});

describe('Freigabe', () => {
  const ANNAHME = { dokumentLabel: 'Angebot AN-2026-0815', vorname: 'Max', nachname: 'Mustermann', bestaetigung: 'true' };

  it('Code anfordern, falscher Code, richtiger Code: Nachweise kommen aus den Konstanten', async () => {
    const uuid = frisch('auswahl');
    const angefordert = await ruf(codePost, kontext(null, { uuid }));
    expect(angefordert).toMatchObject({ status: 200, body: { success: true, erneutAnfordernInSekunden: 30 } });

    const code = mock.zustand(uuid).code!;
    const falsch = code === '000000' ? '111111' : '000000';
    expect(await ruf(akzeptierenPost, kontext({ ...ANNAHME, code: falsch }, { uuid }))).toMatchObject({
      status: 422,
      body: { codeFehler: 'FALSCH', verbleibendeVersuche: 4 },
    });

    const r = await ruf(
      akzeptierenPost,
      kontext({ ...ANNAHME, code: `${code.slice(0, 3)} ${code.slice(3)}`, ausgewaehlteAlternativen: ['blk-3', 'blk-5'], knopfText: 'gefälscht', clientIp: '6.6.6.6' }, { uuid }),
    );
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ success: true });
    const gemeldet = mock.zustand(uuid).anfragen.at(-1)!.body;
    expect(gemeldet).toMatchObject({
      unterzeichnerName: 'Max Mustermann',
      ausgewaehlteAlternativen: ['blk-3', 'blk-5'],
      clientIp: '203.0.113.7',
      userAgent: 'Testbrowser',
      datenschutzStand: DATENSCHUTZ_STAND,
      bestaetigungText: BESTAETIGUNG_TEXT('Angebot AN-2026-0815'),
      knopfText: KNOPF_TEXT,
    });
    // Schon ein `false` würde das ERP als „erst nach Ablauf der Widerrufsfrist beginnen“ lesen.
    for (const name of ['vorzeitigerBeginn', 'vorzeitigerBeginnText', 'widerrufBelehrungStand']) expect(gemeldet).not.toHaveProperty(name);
  });

  it('nach 15 Fehleingaben ist online gesperrt, auch das Anfordern', async () => {
    const uuid = frisch('offen');
    let letzte;
    for (let runde = 0; runde < 3; runde++) {
      await ruf(codePost, kontext(null, { uuid }));
      for (let i = 0; i < 5; i++) {
        const falsch = mock.zustand(uuid).code === '000000' ? '111111' : '000000';
        letzte = await ruf(akzeptierenPost, kontext({ ...ANNAHME, code: falsch }, { uuid }));
      }
      mock.zustand(uuid).uhrVersatzMs += 31_000;
    }
    expect(letzte).toMatchObject({ status: 422, body: { codeFehler: 'ONLINE_GESPERRT' } });
    expect((await ruf(codePost, kontext(null, { uuid }))).status).toBe(423);
  });

  it.each([
    [{ bestaetigung: '' }, 'bestätigen'],
    [{ vorname: 'M' }, 'Nachname'],
    [{ code: '12' }, '6-stelligen'],
  ])('unvollständig %j: 400 ohne ERP-Aufruf', async (abweichung, text) => {
    const uuid = frisch('offen');
    const r = await ruf(akzeptierenPost, kontext({ ...ANNAHME, code: '123456', ...abweichung }, { uuid }));
    expect(r.status).toBe(400);
    expect(r.body.message).toContain(text);
    expect(mock.zustand(uuid).anfragen).toHaveLength(0);
  });

  it('ERP-Texte gehen nur bei 400 und 422 an den Browser', async () => {
    const r = await ruf(codePost, kontext(null, { uuid: frisch('ohne-email') }));
    expect(r).toMatchObject({ status: 409, body: { success: false } });
    expect(r.body).not.toHaveProperty('message');
    const kaputt = await ruf(codePost, kontext(null, { uuid: frisch('erp-fehler') }));
    expect(kaputt).toMatchObject({ status: 502, body: { success: false } });
    expect(JSON.stringify(kaputt.body)).not.toContain('NullPointer');
  });

  it('ungültige Kennung: 404 ohne ERP', async () => {
    vi.stubEnv('ERP_BASE_URL', '');
    for (const uuid of ['../../admin', 'abc']) {
      expect((await ruf(codePost, kontext(null, { uuid }))).status).toBe(404);
      expect((await ruf(akzeptierenPost, kontext(ANNAHME, { uuid }))).status).toBe(404);
      expect(((await pdfGet(kontext(null, { uuid }))) as Response).status).toBe(404);
      expect(await ladeFreigabe(uuid)).toEqual({ zustand: 'nicht_gefunden' });
    }
  });

  it('bremst das Anfordern von Codes und fremde Herkunft', async () => {
    const uuid = frisch('offen');
    expect((await ruf(codePost, kontext(null, { uuid, headers: { origin: 'https://boese.test' } }))).status).toBe(403);
    expect((await ruf(akzeptierenPost, kontext(ANNAHME, { uuid, headers: { origin: 'https://boese.test' } }))).status).toBe(403);
    for (let i = 0; i < 10; i++) await ruf(codePost, kontext(null, { uuid }));
    const r = await ruf(codePost, kontext(null, { uuid }));
    expect(r.status).toBe(429);
    expect(r.body).not.toHaveProperty('erneutAnfordernInSekunden');
  });

  it('PDF: nur echtes PDF, nie zwischengespeichert', async () => {
    const r = (await pdfGet(kontext(null, { uuid: frisch('offen') }))) as Response;
    expect(r.headers.get('content-type')).toBe('application/pdf');
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(((await pdfGet(kontext(null, { uuid: frisch('erp-fehler') }))) as Response).status).toBe(502);
  });

  it.each([
    ['offen', 'offen'],
    ['angenommen', 'angenommen'],
    ['abgelaufen', 'abgelaufen'],
    ['zurueckgezogen', 'zurueckgezogen'],
    ['unbekannt', 'nicht_gefunden'],
    ['erp-fehler', 'nicht_erreichbar'],
  ])('ladeFreigabe: %s → %s', async (fall, zustand) => {
    const uuid = frisch(fall);
    expect((await ladeFreigabe(uuid)).zustand).toBe(zustand);
    const geloescht = mock.zustand(uuid).anfragen.some((a) => a.methode === 'DELETE');
    expect(geloescht).toBe(fall === 'abgelaufen');
  });

  it('das Log nennt nie die Kennung der Freigabe', async () => {
    const uuid = frisch('erp-fehler');
    await ladeFreigabe(uuid);
    await ruf(codePost, kontext(null, { uuid }));
    expect(log.length).toBeGreaterThan(0);
    expect(log.join('\n')).not.toContain(uuid);
  });
});
