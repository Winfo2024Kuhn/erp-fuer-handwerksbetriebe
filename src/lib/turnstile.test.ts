/** Prüfung bei Cloudflare, mit nachgestellten Antworten. */
import { beforeEach, expect, it, vi } from 'vitest';
import { pruefeTurnstile } from './turnstile';

const cloudflare = vi.fn<typeof fetch>();
const antwortet = (daten: unknown, status = 200) => cloudflare.mockResolvedValueOnce(new Response(JSON.stringify(daten), { status }));

beforeEach(() => {
  cloudflare.mockReset();
  vi.stubGlobal('fetch', cloudflare);
  vi.stubEnv('TURNSTILE_SITE_KEY', 'oeffentlich');
  vi.stubEnv('TURNSTILE_SECRET_KEY', 'geheim');
});

it.each(['TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY'])('ohne %s ist die Prüfung aus', async (name) => {
  vi.stubEnv(name, '');
  expect(await pruefeTurnstile('')).toEqual({ art: 'aus' });
  expect(cloudflare).not.toHaveBeenCalled();
});

it.each(['', 'x'.repeat(2049)])('fehlender oder überlanger Nachweis: abgelehnt, ohne Cloudflare zu fragen', async (nachweis) => {
  expect((await pruefeTurnstile(nachweis)).art).toBe('abgelehnt');
  expect(cloudflare).not.toHaveBeenCalled();
});

it('schickt nur Schlüssel und Nachweis', async () => {
  antwortet({ success: true });
  expect(await pruefeTurnstile('nachweis')).toEqual({ art: 'ok' });
  expect(String(cloudflare.mock.calls[0][1]?.body)).toBe('secret=geheim&response=nachweis');
});

it.each([
  ['invalid-input-response', 'abgelehnt'],
  ['timeout-or-duplicate', 'abgelehnt'],
  ['invalid-input-secret', 'unklar'],
  ['internal-error', 'unklar'],
])('%s → %s', async (code, art) => {
  antwortet({ success: false, 'error-codes': [code] });
  expect(await pruefeTurnstile('nachweis')).toEqual({ art, detail: code });
});

it('Cloudflare nicht erreichbar oder ohne JSON: unklar', async () => {
  cloudflare.mockRejectedValueOnce(new TypeError('weg'));
  expect((await pruefeTurnstile('nachweis')).art).toBe('unklar');
  cloudflare.mockResolvedValueOnce(new Response('<html>', { status: 502 }));
  expect((await pruefeTurnstile('nachweis')).art).toBe('unklar');
});
