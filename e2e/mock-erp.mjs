/**
 * Nachbau der ERP-Schnittstellen `/api/internal/freigabe/**` und `/api/internal/anfrage` für Tests.
 * Alle Daten sind erfunden. Der Vertrag:
 *
 * - `POST /api/internal/anfrage`                      Anfrage anlegen (multipart, Teil `anfrage` als JSON)
 * - `GET  /api/internal/freigabe/{uuid}`              Freigabe-Ansicht
 * - `GET|DELETE /api/internal/freigabe/{uuid}/pdf`    kleines PDF
 * - `POST /api/internal/freigabe/{uuid}/code`         Code erzeugen (30 s Sperre, 5 je Stunde)
 * - `POST /api/internal/freigabe/{uuid}/akzeptieren`  Annahme mit Code (15 min gültig)
 *
 * Fehleingaben: Nach 5 falschen Eingaben eines Codes verschickt der Mock selbst einen neuen
 * (NEUER_CODE_VERSCHICKT). Geht das wegen Sperre oder Stundenlimit nicht, ist der Code GESPERRT.
 * Nach 15 Fehleingaben insgesamt ist die Online-Freigabe gesperrt (422, beim Anfordern 423).
 *
 * Welcher Fall kommt, entscheidet der erste Block der uuid, siehe `mock-daten.mjs`.
 * Jeder Aufruf ohne passenden `X-ERP-Website-Key` bekommt 401.
 *
 * Steuerung für die Tests (nicht Teil des Vertrags):
 * - `GET  /__mock/freigabe/{uuid}`  Zustand inkl. aktuellem Code und aller Aufrufe
 * - `POST /__mock/freigabe/{uuid}`  `{ vorspulenSekunden, naechsteCodeAntwort, naechsteAkzeptierenAntwort }`
 * - `GET  /__mock/anfragen`         alle angenommenen Anfragen
 * - `POST /__mock/anfragen`         `{ naechsteAntwort: { status, body } }`
 * - `POST /__mock/reset`
 *
 * Direkt gestartet (`node e2e/mock-erp.mjs`) lauscht er auf `MOCK_ERP_PORT`.
 */
import http from 'node:http';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { baueAnsicht, PDF, szenario } from './mock-daten.mjs';

export const SPERRE_SEKUNDEN = 30;
export const GUELTIG_MINUTEN = 15;
export const MAX_VERSUCHE = 5;
export const MAX_FEHLER_GESAMT = 15;
export const STUNDENLIMIT = 5;
export const EMAIL_MASKIERT = 'm•••@example.com';

/**
 * @typedef {{ methode: string | undefined, pfad: string, headers: import('node:http').IncomingHttpHeaders, body: any }} MockAnfrage
 * @typedef {{ status: number, body?: unknown }} MockAntwort
 * @typedef {{
 *   status: string, akzeptiertAm: string | null, unterzeichnerName: string | null,
 *   code: string | null, codeGueltigBis: number,
 *   letzterVersand: number, versendet: number[], versuche: number, gesperrt: boolean, uhrVersatzMs: number,
 *   fehlerGesamt: number, onlineGesperrt: boolean,
 *   naechsteCodeAntwort: MockAntwort[], naechsteAkzeptierenAntwort: MockAntwort[], anfragen: MockAnfrage[]
 * }} MockFreigabe
 */

/** @returns {MockFreigabe} */
function neuerZustand() {
  return {
    status: 'PENDING',
    akzeptiertAm: null,
    unterzeichnerName: null,
    code: null,
    codeGueltigBis: 0,
    letzterVersand: 0,
    versendet: [],
    versuche: 0,
    gesperrt: false,
    fehlerGesamt: 0,
    onlineGesperrt: false,
    uhrVersatzMs: 0,
    naechsteCodeAntwort: [],
    naechsteAkzeptierenAntwort: [],
    anfragen: [],
  };
}

/**
 * Erzeugt einen neuen Code, sofern Sperre und Stundenlimit es zulassen.
 * @param {MockFreigabe} z
 * @param {number} jetzt
 * @returns {{ ok: true } | { ok: false, rest: number, message: string }}
 */
function versendeCode(z, jetzt) {
  const seitLetztem = (jetzt - z.letzterVersand) / 1000;
  if (seitLetztem < SPERRE_SEKUNDEN) {
    const rest = Math.ceil(SPERRE_SEKUNDEN - seitLetztem);
    return { ok: false, rest, message: `Bitte warten Sie noch ${rest} Sekunden, bevor Sie einen neuen Code anfordern.` };
  }
  const inDerLetztenStunde = z.versendet.filter((t) => jetzt - t < 3600_000);
  if (inDerLetztenStunde.length >= STUNDENLIMIT) {
    const rest = Math.ceil((inDerLetztenStunde[0] + 3600_000 - jetzt) / 1000);
    return { ok: false, rest, message: 'Sie haben in der letzten Stunde zu viele Codes angefordert.' };
  }
  z.code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  z.codeGueltigBis = jetzt + GUELTIG_MINUTEN * 60_000;
  z.letzterVersand = jetzt;
  z.versendet.push(jetzt);
  z.versuche = 0;
  z.gesperrt = false;
  return { ok: true };
}

/** Liest den Teil `anfrage` wie das ERP (`@RequestPart String anfrage`). */
async function leseAnfrage(roh, contentType) {
  try {
    const formular = await new Response(roh, { headers: { 'Content-Type': contentType ?? '' } }).formData();
    return JSON.parse(String(formular.get('anfrage')));
  } catch {
    return null;
  }
}

/** Pflichtfelder und Längen aus `AnfrageFunnelRequestDto`. */
function fehlendeFelder(d) {
  const fehlt = ['serviceTyp', 'nachricht', 'vorname', 'nachname', 'email'].filter((f) => !String(d[f] ?? '').trim());
  if (!Array.isArray(d.projektarten) || d.projektarten.length === 0) fehlt.push('projektarten');
  if (String(d.nachricht ?? '').length > 5000) fehlt.push('nachricht');
  if (d.kundenart === 'FIRMA' && !d.firmenname) fehlt.push('firmennameAngegeben');
  if (d.datenschutzAkzeptiert !== true) fehlt.push('datenschutzAkzeptiert');
  return fehlt;
}

const ONLINE_GESPERRT_TEXT =
  'Die Online-Freigabe ist aus Sicherheitsgründen gesperrt. Bitte rufen Sie uns an, dann bestätigen wir die Freigabe telefonisch.';

const lokaleZeit = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 19);

/**
 * @param {{ port?: number, host?: string, schluessel?: string | null }} [optionen]
 */
export async function starteMockErp({ port = 0, host = '127.0.0.1', schluessel = 'e2e-schluessel' } = {}) {
  /** @type {Map<string, MockFreigabe>} */
  const freigaben = new Map();
  const zustand = (uuid) => {
    if (!freigaben.has(uuid)) freigaben.set(uuid, neuerZustand());
    return /** @type {MockFreigabe} */ (freigaben.get(uuid));
  };

  /** @type {{ code: string | undefined, daten: any }[]} */
  const anfragen = [];
  /** @type {MockAntwort[]} */
  const naechsteAnfrageAntwort = [];

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const roh = Buffer.concat(chunks).toString('utf8');
    let body = null;
    try { body = roh ? JSON.parse(roh) : null; } catch { body = roh; }

    const url = new URL(req.url ?? '/', 'http://mock');
    const json = (status, daten) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(daten === undefined ? '' : JSON.stringify(daten));
    };

    /* ---- Steuerung ---- */
    if (url.pathname === '/__mock/reset' && req.method === 'POST') {
      freigaben.clear();
      anfragen.length = 0;
      naechsteAnfrageAntwort.length = 0;
      return json(200, { ok: true });
    }
    if (url.pathname === '/__mock/anfragen') {
      if (req.method === 'POST' && body?.naechsteAntwort) naechsteAnfrageAntwort.push(body.naechsteAntwort);
      return json(200, anfragen);
    }
    const steuer = url.pathname.match(/^\/__mock\/freigabe\/([^/]+)$/);
    if (steuer) {
      const z = zustand(decodeURIComponent(steuer[1]));
      if (req.method === 'POST' && body && typeof body === 'object') {
        if (typeof body.vorspulenSekunden === 'number') z.uhrVersatzMs += body.vorspulenSekunden * 1000;
        if (body.naechsteCodeAntwort) z.naechsteCodeAntwort.push(body.naechsteCodeAntwort);
        if (body.naechsteAkzeptierenAntwort) z.naechsteAkzeptierenAntwort.push(body.naechsteAkzeptierenAntwort);
      }
      return json(200, z);
    }

    /* ---- ERP-Vertrag ---- */
    if (url.pathname === '/api/internal/anfrage' && req.method === 'POST') {
      if (schluessel && req.headers['x-erp-website-key'] !== schluessel) {
        return json(401, { success: false, message: 'Nicht autorisiert.' });
      }
      const vorgabe = naechsteAnfrageAntwort.shift();
      if (vorgabe) return json(vorgabe.status, vorgabe.body);
      const daten = await leseAnfrage(roh, req.headers['content-type']);
      const felder = daten ? fehlendeFelder(daten) : [];
      if (!daten || felder.length > 0) {
        return json(400, { success: false, message: 'Bitte prüfen Sie Ihre Angaben.', felder });
      }
      anfragen.push({ code: String(req.headers['x-anfrage-code'] ?? ''), daten });
      return json(201, { success: true, anfrageId: 100 + anfragen.length, message: 'Anfrage gespeichert.' });
    }

    const m = url.pathname.match(/^\/api\/internal\/freigabe\/([^/]+)(?:\/(pdf|code|akzeptieren))?$/);
    if (!m) return json(404);
    const uuid = decodeURIComponent(m[1]);
    const art = m[2] ?? 'ansicht';
    const z = zustand(uuid);
    z.anfragen.push({ methode: req.method, pfad: url.pathname, headers: req.headers, body });

    if (schluessel && req.headers['x-erp-website-key'] !== schluessel) return json(401, { message: 'Unauthorized' });
    const fall = szenario(uuid);
    if (fall === 'unbekannt') return json(404);
    if (fall === 'erp-fehler') return json(500, { message: 'NullPointerException in FreigabeService' });
    if (fall === 'haengt') return; // Antwortet nie, die Website muss selbst abbrechen.
    if (z.status === 'PENDING') {
      if (fall === 'angenommen') Object.assign(z, { status: 'ACCEPTED', akzeptiertAm: '2026-12-20T14:35:10' });
      if (fall === 'abgelaufen') z.status = 'EXPIRED';
      if (fall === 'zurueckgezogen') z.status = 'REVOKED';
    }

    const jetzt = Date.now() + z.uhrVersatzMs;

    if (art === 'ansicht' && req.method === 'GET') return json(200, baueAnsicht(uuid, z));

    if (art === 'pdf') {
      if (req.method === 'DELETE') return z.status === 'EXPIRED' ? json(204) : json(409);
      if (z.status === 'EXPIRED' || z.status === 'REVOKED') return json(410);
      res.writeHead(200, { 'Content-Type': 'application/pdf' });
      return res.end(PDF);
    }

    if (art === 'code' && req.method === 'POST') {
      const vorgabe = z.naechsteCodeAntwort.shift();
      if (vorgabe) return json(vorgabe.status, vorgabe.body);
      if (fall === 'ohne-email') {
        return json(409, {
          success: false,
          message: 'Für dieses Angebot ist keine E-Mail-Adresse hinterlegt. Bitte rufen Sie uns an.',
        });
      }
      if (z.status !== 'PENDING') {
        return json(410, { success: false, message: 'Diese Freigabe ist nicht mehr offen.' });
      }
      if (z.onlineGesperrt) return json(423, { success: false, message: ONLINE_GESPERRT_TEXT });
      const versand = versendeCode(z, jetzt);
      if (!versand.ok) {
        return json(429, { success: false, message: versand.message, erneutAnfordernInSekunden: versand.rest });
      }
      return json(200, {
        success: true,
        emailMaskiert: EMAIL_MASKIERT,
        gueltigBis: lokaleZeit(z.codeGueltigBis),
        erneutAnfordernInSekunden: SPERRE_SEKUNDEN,
      });
    }

    const annahme = (unterzeichnerName) => ({
      success: true,
      uuid,
      dokumentNummer: 'AN-2026-0815',
      dokumentArt: 'Angebot',
      akzeptiertAm: z.akzeptiertAm,
      hashAcceptance: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      unterzeichnerName,
    });

    if (art === 'akzeptieren' && req.method === 'POST') {
      const vorgabe = z.naechsteAkzeptierenAntwort.shift();
      if (vorgabe) return json(vorgabe.status, vorgabe.body);
      // Wie das echte ERP: Eine schon angenommene Freigabe liefert idempotent die erste
      // Annahme zurück (Doppelklick), ohne den Code erneut zu prüfen.
      if (z.status === 'ACCEPTED') return json(200, annahme(z.unterzeichnerName));
      if (z.status !== 'PENDING') {
        return json(410, { success: false, message: 'Diese Freigabe ist nicht mehr gültig.' });
      }
      const code = body && typeof body === 'object' ? body.code : null;
      if (typeof code !== 'string' || !/^\d{6}$/.test(code)) {
        return json(400, { success: false, message: 'Der Bestätigungscode fehlt.' });
      }
      const fehler = (codeFehler, message, verbleibendeVersuche, extra = {}) =>
        json(422, { success: false, message, codeFehler, verbleibendeVersuche, ...extra });
      const gesperrtText = 'Der Code wurde zu oft falsch eingegeben. Bitte fordern Sie einen neuen Code an.';
      const gesperrt = () => {
        const rest = Math.ceil(SPERRE_SEKUNDEN - (jetzt - z.letzterVersand) / 1000);
        return fehler('GESPERRT', gesperrtText, null, rest > 0 ? { erneutAnfordernInSekunden: rest } : {});
      };
      if (z.onlineGesperrt) return fehler('ONLINE_GESPERRT', ONLINE_GESPERRT_TEXT, null);
      if (!z.code) {
        return fehler('NICHT_ANGEFORDERT', 'Für diese Freigabe wurde noch kein Code angefordert.', null);
      }
      if (z.gesperrt) return gesperrt();
      if (jetzt > z.codeGueltigBis) {
        return fehler('ABGELAUFEN', 'Der Code ist abgelaufen. Bitte fordern Sie einen neuen Code an.', null);
      }
      if (code !== z.code) {
        z.versuche += 1;
        z.fehlerGesamt += 1;
        if (z.fehlerGesamt >= MAX_FEHLER_GESAMT) {
          z.onlineGesperrt = true;
          z.code = null;
          return fehler('ONLINE_GESPERRT', ONLINE_GESPERRT_TEXT, null);
        }
        if (z.versuche >= MAX_VERSUCHE) {
          if (versendeCode(z, jetzt).ok) {
            return fehler(
              'NEUER_CODE_VERSCHICKT',
              'Der Code wurde zu oft falsch eingegeben. Wir haben Ihnen einen neuen Code geschickt.',
              null,
              { emailMaskiert: EMAIL_MASKIERT, erneutAnfordernInSekunden: SPERRE_SEKUNDEN },
            );
          }
          z.gesperrt = true;
          return gesperrt();
        }
        return fehler('FALSCH', 'Der Code stimmt nicht.', MAX_VERSUCHE - z.versuche);
      }
      z.status = 'ACCEPTED';
      z.akzeptiertAm = lokaleZeit(jetzt);
      z.code = null;
      z.unterzeichnerName = body && typeof body === 'object' ? body.unterzeichnerName : null;
      return json(200, annahme(z.unterzeichnerName));
    }

    return json(405);
  });

  await new Promise((resolve) => server.listen(port, host, () => resolve(undefined)));
  const adresse = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    url: `http://${host}:${adresse.port}`,
    port: adresse.port,
    /** @type {(uuid: string) => MockFreigabe} */
    zustand: (uuid) => zustand(uuid),
    anfragen,
    close: () => new Promise((resolve) => server.close(() => resolve(undefined))),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.MOCK_ERP_PORT ?? 4398);
  const { url } = await starteMockErp({ port, schluessel: process.env.MOCK_ERP_KEY ?? 'e2e-schluessel' });
  console.log(`Mock-ERP läuft auf ${url}`);
}
