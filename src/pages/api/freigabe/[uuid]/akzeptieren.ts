import type { APIRoute } from 'astro';
import { feld, fremdeHerkunft, HERKUNFT_FEHLT, json, leseFormular } from '../../../../lib/api';
import { gebremst } from '../../../../lib/begrenzung';
import { anschluss, besucherIp, herkunft } from '../../../../lib/besucher';
import { freigabePfad, istUuid, rufeErp } from '../../../../lib/erp';
import { antwortFuerKunden, erpFehltAntwort, leseAuswahl } from '../../../../lib/freigabe-annahme';
import { CODE_FORMAT_MELDUNG, istCodeGueltig, saeubereCode } from '../../../../lib/freigabe-code';
import {
  BESTAETIGUNG_TEXT,
  DATENSCHUTZ_STAND,
  KNOPF_TEXT,
  bereinigeDokumentLabel,
} from '../../../../lib/freigabe-recht';

export const prerender = false;

const ungueltig = (message: string, extra: object = {}) => json({ success: false, message, ...extra }, 400);

/** Nimmt die Freigabe samt Code an. Verbindlich prüft und speichert das ERP. */
export const POST: APIRoute = async ({ params, request, url, clientAddress }) => {
  if (fremdeHerkunft(request, url)) return json(HERKUNFT_FEHLT, 403);
  const { uuid } = params;
  if (!istUuid(uuid)) return json({ success: false }, 404);

  const warten = gebremst('akzeptieren', anschluss(besucherIp(clientAddress)));
  if (warten > 0) return json({ success: false }, 429, { 'Retry-After': String(warten) });

  const formular = await leseFormular(request);
  if (!formular.ok) return json({ success: false, message: 'Ungültige Anfrage.' }, formular.status);
  const { daten } = formular;

  // Einziges Pflicht-Häkchen. Zum Datenschutz steht ein Hinweis über dem Knopf.
  if (feld(daten, 'bestaetigung') !== 'true') return ungueltig('Bitte bestätigen Sie den Auftrag.');

  const vorname = feld(daten, 'vorname').trim().slice(0, 80);
  const nachname = feld(daten, 'nachname').trim().slice(0, 80);
  if (vorname.length < 2 || nachname.length < 2) return ungueltig('Bitte geben Sie Vor- und Nachname an.');

  const code = saeubereCode(feld(daten, 'code'));
  if (!istCodeGueltig(code)) return ungueltig(CODE_FORMAT_MELDUNG, { codeFehler: 'FORMAT' });

  const annahme = {
    vorname,
    nachname,
    unterzeichnerName: `${vorname} ${nachname}`.slice(0, 160),
    bestaetigung: true,
    // Nur die Kennungen, nie ein Betrag: Gerechnet wird im ERP.
    ausgewaehlteAlternativen: leseAuswahl(daten),
    ...herkunft(request.headers, clientAddress),
    code,
    // Nachweis, welche Fassung und welche Wortlaute galten: aus den Konstanten der Website, nie aus dem
    // Browser. Der Browser liefert nur die Bezeichnung des Dokuments, das ERP prüft sie gegen seine Daten.
    // Die Widerrufsfelder des ERP bleiben bewusst weg: Aufträge kommen nur von Betrieben.
    datenschutzStand: DATENSCHUTZ_STAND,
    bestaetigungText: BESTAETIGUNG_TEXT(bereinigeDokumentLabel(feld(daten, 'dokumentLabel'))),
    knopfText: KNOPF_TEXT,
  };

  try {
    const antwort = await rufeErp(freigabePfad(uuid, '/akzeptieren'), { methode: 'POST', body: annahme, zeitlimitMs: 30_000 });
    return antwortFuerKunden(antwort, 'Annahme');
  } catch (e) {
    return erpFehltAntwort(e, 'Annahme');
  }
};
