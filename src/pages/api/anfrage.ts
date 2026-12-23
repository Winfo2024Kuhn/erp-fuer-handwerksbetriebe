import type { APIRoute } from 'astro';
import { baueErpAnfrage, EMAIL_DOMAIN_FEHLER, fehlerAusErp, leseFormularEingabe, pruefeEingabe, type Feldfehler } from '../../lib/anfrage-daten';
import { anfrageLoggen, neuerFehlercode } from '../../lib/anfrage-log';
import { feld, fremdeHerkunft, HERKUNFT_FEHLT, json, leseFormular } from '../../lib/api';
import { gebremst } from '../../lib/begrenzung';
import { anschluss, besucherIp } from '../../lib/besucher';
import { emailDomain, mailDomainPruefen } from '../../lib/email-domain';
import { alsJson, ErpNichtErreichbar, rufeErp, type ErpAntwort } from '../../lib/erp';
import { DATENSCHUTZ_STAND } from '../../lib/freigabe-recht';
import { DAUER, KOEDER, pruefeSpam, SPAM_TEXT, TURNSTILE_FELD } from '../../lib/spamschutz';
import { pruefeTurnstile, TURNSTILE_TEXT } from '../../lib/turnstile';

export const prerender = false;

const PRUEFEN = 'Bitte prüfen Sie die markierten Felder.';

/** Nimmt das Anfrageformular an und gibt es ans ERP weiter. Das ERP legt Kunde und Anfrage an. */
export const POST: APIRoute = async ({ request, url, clientAddress }) => {
  const start = Date.now();
  const code = neuerFehlercode();
  const log = { code, ua: request.headers.get('user-agent') };

  const ablehnen = (
    status: number,
    grund: string,
    message: string,
    extra: { felder?: Feldfehler; detail?: string; headers?: Record<string, string> } = {},
  ) => {
    anfrageLoggen({ ...log, ok: false, status, grund, dauerMs: Date.now() - start, detail: extra.detail });
    return json({ success: false, message, felder: extra.felder, fehlercode: code }, status, extra.headers);
  };
  const technisch = (status: number, grund: string, detail?: string) =>
    ablehnen(status, grund, 'Ihre Anfrage ist wegen eines technischen Problems nicht angekommen.', { detail });

  if (fremdeHerkunft(request, url)) return json(HERKUNFT_FEHLT, 403);

  const ip = besucherIp(clientAddress);
  const warten = gebremst('anfrage', anschluss(ip));
  if (warten > 0) {
    return ablehnen(429, 'gebremst', 'Von Ihrem Anschluss kamen gerade viele Anfragen. Bitte versuchen Sie es in einer Viertelstunde noch einmal.', {
      headers: { 'Retry-After': String(warten) },
    });
  }

  const formular = await leseFormular(request);
  if (!formular.ok) {
    return formular.status === 413
      ? ablehnen(413, 'zu_gross', 'Die Anfrage ist zu lang. Bitte kürzen Sie die Nachricht.')
      : ablehnen(400, 'formular', 'Die Anfrage kam unvollständig an. Bitte senden Sie noch einmal.');
  }
  const { daten } = formular;

  const spam = pruefeSpam(feld(daten, KOEDER), feld(daten, DAUER));
  if (spam) return ablehnen(422, spam, SPAM_TEXT[spam]);

  const eingabe = leseFormularEingabe(daten);
  const felder = pruefeEingabe(eingabe);
  if (Object.keys(felder).length > 0) {
    return ablehnen(400, 'eingabe', PRUEFEN, { felder, detail: Object.keys(felder).join(',') });
  }

  const turnstile = await pruefeTurnstile(feld(daten, TURNSTILE_FELD));
  if (turnstile.art === 'abgelehnt') return ablehnen(403, 'turnstile', TURNSTILE_TEXT, { detail: turnstile.detail });
  if (turnstile.art === 'unklar') console.error(`[anfrage] ${code} Turnstile ohne Ergebnis (${turnstile.detail}), Anfrage geht trotzdem durch`);

  // Nimmt die Domain überhaupt Mails an? Ist das DNS unklar, geht die Anfrage trotzdem durch.
  const domain = emailDomain(eingabe.email);
  if (domain && (await mailDomainPruefen(domain)).ergebnis === 'keine_mail') {
    return ablehnen(400, 'email_domain', PRUEFEN, { felder: { email: EMAIL_DOMAIN_FEHLER } });
  }

  const body = new FormData();
  body.append('anfrage', JSON.stringify(baueErpAnfrage(eingabe, { ip, datenschutzStand: DATENSCHUTZ_STAND })));

  let antwort: ErpAntwort;
  try {
    antwort = await rufeErp('/api/internal/anfrage', {
      methode: 'POST',
      body,
      // Derselbe Code steht dann auch im ERP-Log, so lassen sich beide Seiten abgleichen.
      headers: { 'X-Anfrage-Code': code },
      zeitlimitMs: 20_000,
    });
  } catch (e) {
    const fehler = e instanceof ErpNichtErreichbar ? e : new ErpNichtErreichbar('nicht_erreichbar');
    return technisch(fehler.grund === 'zeitlimit' ? 504 : 502, `erp_${fehler.grund}`, fehler.technik);
  }

  const ergebnis = alsJson(antwort);
  if (antwort.status === 400 || antwort.status === 422) {
    const ausErp = fehlerAusErp(ergebnis?.felder);
    const text = typeof ergebnis?.message === 'string' ? ergebnis.message : PRUEFEN;
    return ablehnen(antwort.status, `erp_${antwort.status}`, Object.keys(ausErp).length ? PRUEFEN : text, {
      felder: ausErp,
      detail: Object.keys(ausErp).join(','),
    });
  }
  if (!antwort.ok || ergebnis?.success !== true) return technisch(502, `erp_${antwort.status}`);

  const erpAnfrageId = typeof ergebnis.anfrageId === 'number' ? ergebnis.anfrageId : undefined;
  anfrageLoggen({ ...log, ok: true, status: 201, erpAnfrageId, dauerMs: Date.now() - start });
  return json({ success: true }, 201);
};
