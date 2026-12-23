import type { APIRoute } from 'astro';
import { gebremst } from '../../../../lib/begrenzung';
import { anschluss, besucherIp } from '../../../../lib/besucher';
import { ErpNichtErreichbar, freigabePfad, istUuid, rufeErp } from '../../../../lib/erp';

export const prerender = false;

const KOPF = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

const text = (inhalt: string, status: number) =>
  new Response(inhalt, { status, headers: { ...KOPF, 'Content-Type': 'text/plain; charset=utf-8' } });

/** Reicht das Angebot als PDF aus dem ERP durch. */
export const GET: APIRoute = async ({ params, clientAddress }) => {
  const { uuid } = params;
  if (!istUuid(uuid)) return text('Dieses Dokument gibt es nicht.', 404);
  if (gebremst('ansicht', anschluss(besucherIp(clientAddress))) > 0) return text('Bitte warten Sie ein paar Minuten.', 429);

  try {
    const antwort = await rufeErp(freigabePfad(uuid, '/pdf'), { zeitlimitMs: 20_000 });
    if (antwort.status === 404 || antwort.status === 410) return text('Dieses Dokument ist nicht mehr abrufbar.', antwort.status);
    // Nur echtes PDF ausliefern, nie eine Fehlerseite des ERP unter der eigenen Adresse.
    const istPdf = antwort.ok && new TextDecoder('latin1').decode(antwort.bytes.slice(0, 5)) === '%PDF-';
    if (!istPdf) {
      console.error(`[freigabe] PDF: ERP antwortet mit ${antwort.status}`);
      return text('Das PDF lässt sich gerade nicht laden.', 502);
    }
    const name = /filename="([^"\r\n]{1,150})"/.exec(antwort.headers.get('content-disposition') ?? '')?.[1] ?? 'Angebot.pdf';
    return new Response(antwort.bytes, {
      headers: {
        ...KOPF,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${name.replace(/[^\w.\- ]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      },
    });
  } catch (e) {
    console.error(`[freigabe] PDF: ${e instanceof ErpNichtErreichbar ? e.message : 'unerwarteter Fehler'}`);
    return text('Das PDF lässt sich gerade nicht laden.', 502);
  }
};
