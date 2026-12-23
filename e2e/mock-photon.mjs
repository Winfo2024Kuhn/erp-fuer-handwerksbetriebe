/**
 * Nachbau des Adressdienstes Photon mit erfundenen Treffern, für Tests und zum Ausprobieren.
 *
 *   MOCK_PHOTON_PORT=4392 node e2e/mock-photon.mjs     und PHOTON_URL=http://127.0.0.1:4392/api/
 *
 * `POST /__mock/modus` mit `{ "modus": "gut" | "langsam" | "fehler" }` stellt das Verhalten um,
 * `GET /__mock/aufrufe` zeigt, was die Website geschickt hat.
 */
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const treffer = (properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [9.93, 49.79] }, properties });
export const TREFFER = [
  treffer({ type: 'house', street: 'Musterstraße', housenumber: '5', postcode: '97070', city: 'Würzburg', countrycode: 'DE', name: 'Café Beispiel' }),
  treffer({ type: 'house', street: 'Musterstraße', housenumber: '5', postcode: '97070', city: 'Würzburg', countrycode: 'DE' }),
  treffer({ type: 'street', name: 'Musterstraße', postcode: '97080', city: 'Würzburg', countrycode: 'DE' }),
  treffer({ type: 'street', name: 'Musterstraße', postcode: '1010', city: 'Wien', countrycode: 'AT' }),
  treffer({ type: 'street', name: 'Rue Exemple', postcode: '75001', city: 'Paris', countrycode: 'FR' }),
  treffer({ type: 'city', name: 'Musterstadt', postcode: '12345', countrycode: 'DE' }),
];

export async function starteMockPhoton({ port = 0, host = '127.0.0.1' } = {}) {
  /** @type {{ suche: string | null, parameter: string[], headers: http.IncomingHttpHeaders }[]} */
  const aufrufe = [];
  const steuerung = { modus: 'gut' };
  const server = http.createServer(async (req, res) => {
    let roh = '';
    for await (const c of req) roh += c;
    const url = new URL(req.url ?? '/', 'http://mock');
    const json = (status, daten) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(daten));
    };
    if (url.pathname === '/__mock/aufrufe') return json(200, aufrufe);
    if (url.pathname === '/__mock/modus') {
      steuerung.modus = JSON.parse(roh).modus;
      return json(200, steuerung);
    }
    aufrufe.push({ suche: url.searchParams.get('q'), parameter: [...new Set(url.searchParams.keys())].sort(), headers: req.headers });
    if (steuerung.modus === 'fehler') return json(503, {});
    if (steuerung.modus === 'langsam') await new Promise((weiter) => setTimeout(weiter, 6000));
    const passt = /^must/i.test(url.searchParams.get('q') ?? '');
    json(200, { type: 'FeatureCollection', features: passt ? TREFFER : [] });
  });
  await new Promise((fertig) => server.listen(port, host, () => fertig(undefined)));
  const adresse = /** @type {import('node:net').AddressInfo} */ (server.address());
  return {
    url: `http://${host}:${adresse.port}/api/`,
    aufrufe,
    steuerung,
    close: () => {
      server.closeAllConnections();
      return new Promise((fertig) => server.close(fertig));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await starteMockPhoton({ port: Number(process.env.MOCK_PHOTON_PORT ?? 4392) });
  console.log(`Photon-Nachbau läuft auf ${url}`);
}
