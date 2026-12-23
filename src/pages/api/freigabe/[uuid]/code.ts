import type { APIRoute } from 'astro';
import { fremdeHerkunft, HERKUNFT_FEHLT, json } from '../../../../lib/api';
import { gebremst } from '../../../../lib/begrenzung';
import { anschluss, besucherIp, herkunft } from '../../../../lib/besucher';
import { freigabePfad, istUuid, rufeErp } from '../../../../lib/erp';
import { antwortFuerKunden, erpFehltAntwort } from '../../../../lib/freigabe-annahme';

export const prerender = false;

/** Lässt das ERP einen Bestätigungscode an die E-Mail-Adresse des Angebots schicken. */
export const POST: APIRoute = async ({ params, request, url, clientAddress }) => {
  if (fremdeHerkunft(request, url)) return json(HERKUNFT_FEHLT, 403);
  const { uuid } = params;
  if (!istUuid(uuid)) return json({ success: false }, 404);

  const warten = gebremst('code', anschluss(besucherIp(clientAddress)));
  if (warten > 0) {
    return json(
      { success: false, message: 'Von Ihrem Anschluss wurden gerade viele Codes angefordert. Bitte warten Sie eine Viertelstunde oder rufen Sie mich an.' },
      429,
      { 'Retry-After': String(warten) },
    );
  }

  try {
    const antwort = await rufeErp(freigabePfad(uuid, '/code'), {
      methode: 'POST',
      body: herkunft(request.headers, clientAddress),
      // Das ERP antwortet erst, wenn der Mailserver die Nachricht angenommen hat.
      zeitlimitMs: 30_000,
    });
    return antwortFuerKunden(antwort, 'Code');
  } catch (e) {
    return erpFehltAntwort(e, 'Code');
  }
};
