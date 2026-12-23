/**
 * Eine Logzeile je Anfrage, auch für abgelehnte. Nie mit Namen, E-Mail, Telefon, Firma oder IP.
 *
 *   [anfrage] k3f9qa OK 201 erp=210 840ms iPhone/Safari
 */
import { randomInt } from 'node:crypto';

const ZEICHEN = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Kurzer Code, den der Besucher am Telefon nennen kann. Geht als `X-Anfrage-Code` auch ins ERP-Log. */
export function neuerFehlercode(laenge = 6): string {
  return Array.from({ length: laenge }, () => ZEICHEN[randomInt(ZEICHEN.length)]).join('');
}

/** "Mozilla/5.0 (iPhone; …) CriOS/…" → "iPhone/Chrome" */
export function geraetKurz(ua: string | null | undefined): string {
  const s = ua || '';
  const erster = (liste: [RegExp, string][]) => liste.find(([muster]) => muster.test(s))?.[1] ?? '?';
  const system = erster([
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/Macintosh|Mac OS X/, 'Mac'],
    [/Linux/, 'Linux'],
  ]);
  const browser = erster([
    [/Edg\//, 'Edge'],
    [/CriOS|Chrome\//, 'Chrome'],
    [/FxiOS|Firefox\//, 'Firefox'],
    [/Safari\//, 'Safari'],
  ]);
  return `${system}/${browser}`;
}

export interface AnfrageLog {
  code: string;
  ok: boolean;
  status: number;
  /** Kurzer Grund bei Fehlern, z. B. „honeypot“ oder „erp_500“. */
  grund?: string;
  erpAnfrageId?: number;
  dauerMs: number;
  ua: string | null;
  /** Nur Technik oder Feldnamen, nie eingegebene Werte. */
  detail?: string;
}

export function anfrageLogZeile(l: AnfrageLog): string {
  return [
    '[anfrage]',
    l.code,
    l.ok ? 'OK' : 'FEHLER',
    String(l.status),
    l.grund && `grund=${l.grund}`,
    l.erpAnfrageId !== undefined && `erp=${l.erpAnfrageId}`,
    `${Math.round(l.dauerMs)}ms`,
    geraetKurz(l.ua),
    l.detail && `(${l.detail.replace(/\s+/g, ' ').slice(0, 200)})`,
  ]
    .filter(Boolean)
    .join(' ');
}

export function anfrageLoggen(l: AnfrageLog): void {
  const zeile = anfrageLogZeile(l);
  if (l.ok) console.log(zeile);
  else if (l.status >= 500) console.error(zeile);
  else console.warn(zeile);
}
