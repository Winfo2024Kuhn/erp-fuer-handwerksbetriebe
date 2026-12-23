import type { APIRoute } from 'astro';
import { SUCHE_MAX, SUCHE_MIN } from '../../lib/adresse';
import { feld, fremdeHerkunft, HERKUNFT_FEHLT, json, leseFormular } from '../../lib/api';
import { gebremst } from '../../lib/begrenzung';
import { anschluss, besucherIp } from '../../lib/besucher';
import { sucheAdressen } from '../../lib/photon';

export const prerender = false;

/** Vorschläge beim Tippen der Adresse. POST, damit der Suchtext in keiner Adresse und keinem Protokoll steht. */
export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  if (fremdeHerkunft(request, url)) return json(HERKUNFT_FEHLT, 403);

  const warten = gebremst('adresse', anschluss(besucherIp(clientAddress)));
  if (warten > 0) return json({ vorschlaege: [] }, 429, { 'Retry-After': String(warten) });

  const formular = await leseFormular(request, 2048);
  if (!formular.ok) return json({ vorschlaege: [] }, formular.status);

  const suche = feld(formular.daten, 'suche').replace(/[\p{Cc}\s]+/gu, ' ').trim();
  if (suche.length < SUCHE_MIN || suche.length > SUCHE_MAX) return json({ vorschlaege: [] });
  return json({ vorschlaege: await sucheAdressen(suche) });
};
