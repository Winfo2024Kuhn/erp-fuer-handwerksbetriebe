/**
 * Der einzige Weg von der Website zum ERP. Nur auf dem Server, nie im Browser.
 * Jeder Aufruf hat ein Zeitlimit, und kein Fehler enthält Adresse, Schlüssel oder Kundendaten.
 */
import { erpBasis, erpHeader } from './umgebung';

/** Das ERP vergibt `UUID.randomUUID()`. Alles andere kommt gar nicht erst in eine ERP-Adresse. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const istUuid = (wert: unknown): wert is string => typeof wert === 'string' && UUID.test(wert);

export type ErpFehlerGrund = 'nicht_eingerichtet' | 'zeitlimit' | 'nicht_erreichbar';

export class ErpNichtErreichbar extends Error {
  constructor(
    readonly grund: ErpFehlerGrund,
    /** Technischer Kurzcode fürs Log, z. B. „ECONNREFUSED“. */
    readonly technik = '',
  ) {
    super(technik ? `${grund} (${technik})` : grund);
  }
}

export interface ErpAntwort {
  status: number;
  ok: boolean;
  headers: Headers;
  bytes: ArrayBuffer;
}

interface ErpAufruf {
  methode?: 'GET' | 'POST' | 'DELETE';
  /** Objekt geht als JSON raus, FormData als Multipart. */
  body?: FormData | object;
  headers?: Record<string, string>;
  zeitlimitMs?: number;
}

/** Ruft das ERP auf und liest die Antwort ganz ein, damit das Zeitlimit auch für den Inhalt gilt. */
export async function rufeErp(pfad: string, aufruf: ErpAufruf = {}): Promise<ErpAntwort> {
  const basis = erpBasis();
  if (!basis) throw new ErpNichtErreichbar('nicht_eingerichtet');

  const { methode = 'GET', body, headers = {}, zeitlimitMs = 10_000 } = aufruf;
  const alsJson = body !== undefined && !(body instanceof FormData);
  try {
    const antwort = await fetch(`${basis}${pfad}`, {
      method: methode,
      headers: { ...(alsJson && { 'Content-Type': 'application/json' }), ...headers, ...erpHeader() },
      body: body instanceof FormData ? body : alsJson ? JSON.stringify(body) : undefined,
      // Eine Weiterleitung würde den Schlüssel an eine fremde Adresse tragen.
      redirect: 'error',
      signal: AbortSignal.timeout(zeitlimitMs),
    });
    return { status: antwort.status, ok: antwort.ok, headers: antwort.headers, bytes: await antwort.arrayBuffer() };
  } catch (e) {
    const fehler = e as { name?: string; cause?: { code?: string } };
    if (fehler?.name === 'TimeoutError') throw new ErpNichtErreichbar('zeitlimit');
    throw new ErpNichtErreichbar('nicht_erreichbar', fehler?.cause?.code ?? fehler?.name ?? '');
  }
}

/** Pfad einer Freigabe. Wirft bei einer ungültigen Kennung, geprüft wird sie vorher mit `istUuid`. */
export function freigabePfad(uuid: string, teil: '' | '/pdf' | '/code' | '/akzeptieren' = ''): string {
  if (!istUuid(uuid)) throw new Error('Ungültige Kennung');
  return `/api/internal/freigabe/${uuid.toLowerCase()}${teil}`;
}

/** JSON-Objekt aus der Antwort, `null` bei leerem oder unlesbarem Inhalt. */
export function alsJson(antwort: ErpAntwort): Record<string, unknown> | null {
  try {
    const daten: unknown = JSON.parse(new TextDecoder().decode(antwort.bytes));
    return daten && typeof daten === 'object' && !Array.isArray(daten) ? (daten as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
