/** Was eine Annahme aus dem Browser übernimmt und was von der ERP-Antwort zurückgeht. */
import { json } from './api';
import { alsJson, ErpNichtErreichbar, type ErpAntwort } from './erp';

/** Kein echtes Dokument hat so viele Varianten, das begrenzt aufgeblähte Anfragen. */
const MAX_IDS = 200;
const MAX_ID_LAENGE = 200;

/**
 * Die blockIds der gewählten Positionen. Sie stehen mehrfach unter demselben Feldnamen.
 * Verbindlich prüft und rechnet das ERP.
 */
export function leseAuswahl(daten: FormData): string[] {
  const ids = daten
    .getAll('ausgewaehlteAlternativen')
    .filter((w): w is string => typeof w === 'string')
    .map((w) => w.trim().slice(0, MAX_ID_LAENGE))
    .filter(Boolean);
  return [...new Set(ids)].slice(0, MAX_IDS);
}

/** Diese Status haben für den Kunden eine Bedeutung. Alles andere ist ein Problem zwischen Website und ERP. */
const FUER_KUNDEN = new Set([400, 404, 409, 410, 422, 423, 429]);
/** Nur diese Felder gehen an den Browser, nie der ganze ERP-Inhalt. */
const FELDER = ['codeFehler', 'verbleibendeVersuche', 'erneutAnfordernInSekunden', 'emailMaskiert', 'gueltigBis'] as const;

/**
 * Übersetzt eine ERP-Antwort für den Browser. Den ERP-Text bekommt der Kunde nur bei 400 und 422 zu
 * sehen, sonst nimmt die Seite ihren eigenen Text zum Status (`freigabe-code.ts`).
 */
export function antwortFuerKunden(antwort: ErpAntwort, vorgang: string): Response {
  const inhalt = alsJson(antwort);
  const ok = antwort.ok && inhalt?.success !== false;
  if (!ok && !FUER_KUNDEN.has(antwort.status)) {
    console.error(`[freigabe] ${vorgang}: ERP antwortet mit ${antwort.status}`);
    return json({ success: false }, 502);
  }
  const body: Record<string, unknown> = { success: ok };
  for (const name of FELDER) {
    if (inhalt?.[name] !== undefined && inhalt[name] !== null) body[name] = inhalt[name];
  }
  if ((antwort.status === 400 || antwort.status === 422) && typeof inhalt?.message === 'string') {
    body.message = inhalt.message.slice(0, 500);
  }
  return json(body, ok ? 200 : antwort.status);
}

/** Antwort, wenn das ERP gar nicht geantwortet hat. Die Kennung der Freigabe steht nie im Log. */
export function erpFehltAntwort(e: unknown, vorgang: string): Response {
  const fehler = e instanceof ErpNichtErreichbar ? e : new ErpNichtErreichbar('nicht_erreichbar');
  console.error(`[freigabe] ${vorgang}: ${fehler.message}`);
  return json({ success: false }, fehler.grund === 'zeitlimit' ? 504 : 502);
}
