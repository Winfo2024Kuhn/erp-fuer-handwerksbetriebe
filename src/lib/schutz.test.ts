/** Spamschutz, Begrenzung, Besucher-Adresse, uuid-Prüfung, Formulargröße, Logzeile, HTML-Bereinigung. */
import { beforeEach, describe, expect, it } from 'vitest';
import { anfrageLogZeile, geraetKurz, neuerFehlercode } from './anfrage-log';
import { fremdeHerkunft, leseFormular } from './api';
import { begrenzungZuruecksetzen, gebremst, GRENZEN } from './begrenzung';
import { anschluss, besucherIp } from './besucher';
import { freigabePfad, istUuid } from './erp';
import { hatSichtbarenText, sanitizeBeschreibungHtml } from './sanitize-html';
import { MIN_DAUER_MS, pruefeSpam } from './spamschutz';

describe('pruefeSpam', () => {
  it.each([
    ['', String(MIN_DAUER_MS), null],
    ['', '90000', null],
    ['', String(MIN_DAUER_MS - 1), 'zu_schnell'],
    ['', '', 'zu_schnell'],
    ['', 'abc', 'zu_schnell'],
    ['', '-1', 'zu_schnell'],
    ['http://spam.example', '90000', 'honeypot'],
  ])('Köder %j, Dauer %j → %j', (koeder, dauer, erwartet) => expect(pruefeSpam(koeder, dauer)).toBe(erwartet));
});

describe('gebremst', () => {
  beforeEach(begrenzungZuruecksetzen);

  it('bremst erst nach der Grenze und gibt nach dem Fenster wieder frei', () => {
    for (let i = 0; i < GRENZEN.code.max; i++) expect(gebremst('code', 'a', 1000)).toBe(0);
    expect(gebremst('code', 'a', 1000)).toBe(900);
    expect(gebremst('code', 'a', 1000 + GRENZEN.code.fensterMs)).toBe(0);
  });

  it('zählt je Anschluss und je Art getrennt', () => {
    for (let i = 0; i < GRENZEN.anfrage.max; i++) gebremst('anfrage', 'a', 1000);
    expect(gebremst('anfrage', 'a', 1000)).toBeGreaterThan(0);
    expect(gebremst('anfrage', 'b', 1000)).toBe(0);
    expect(gebremst('code', 'a', 1000)).toBe(0);
  });
});

describe('Besucher-Adresse', () => {
  it('entpackt IPv4 in IPv6 und kommt ohne Adresse aus', () => {
    expect(besucherIp('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(besucherIp(undefined)).toBe('');
  });

  it('fasst IPv6 zum /64-Netz zusammen, egal wie die Adresse geschrieben ist', () => {
    expect(anschluss('2001:db8:0:1::5')).toBe('2001:db8:0:1');
    expect(anschluss('2001:0DB8:0000:0001:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:0:1');
    expect(anschluss('2001:db8::1')).toBe('2001:db8:0:0');
    expect(anschluss('203.0.113.7')).toBe('203.0.113.7');
  });
});

describe('uuid', () => {
  const gut = 'A0000000-1111-4111-8111-000000000001';

  it('nimmt nur die Form des ERP an', () => {
    expect(istUuid(gut)).toBe(true);
    expect(freigabePfad(gut, '/pdf')).toBe('/api/internal/freigabe/a0000000-1111-4111-8111-000000000001/pdf');
  });

  it.each(['', 'x', '../admin', `${gut}/pdf`, `${gut}\n`, ` ${gut}`, `${gut}?a=1`, gut.replaceAll('-', ''), '%2e%2e%2f', undefined, 5])(
    'lehnt %j ab',
    (wert) => {
      expect(istUuid(wert)).toBe(false);
      expect(() => freigabePfad(wert as string)).toThrow();
    },
  );
});

describe('leseFormular', () => {
  const anfrage = (body: BodyInit, headers = {}) =>
    new Request('http://x.test', { method: 'POST', body, headers, duplex: 'half' } as RequestInit);

  it('liest ein normales Formular', async () => {
    const f = new FormData();
    f.set('a', 'ä');
    const r = await leseFormular(anfrage(f));
    expect(r.ok && r.daten.get('a')).toBe('ä');
  });

  it('bricht zu große Inhalte auch ohne Content-Length ab', async () => {
    let gelesen = 0;
    const strom = new ReadableStream({
      pull(c) {
        gelesen += 1;
        c.enqueue(new Uint8Array(1024));
      },
    });
    const r = await leseFormular(anfrage(strom, { 'Content-Type': 'application/x-www-form-urlencoded' }), 4096);
    expect(r).toEqual({ ok: false, status: 413 });
    expect(gelesen).toBeLessThan(10);
  });

  it('meldet Unlesbares und Leeres als 400', async () => {
    expect(await leseFormular(anfrage('{}', { 'Content-Type': 'application/json' }))).toEqual({ ok: false, status: 400 });
    expect(await leseFormular(new Request('http://x.test', { method: 'POST' }))).toEqual({ ok: false, status: 400 });
  });
});

it('fremdeHerkunft: eigene und fehlende Herkunft ja, alles andere nein', () => {
  const url = new URL('https://seite.test/api');
  const mit = (origin?: string) => new Request(url, { headers: origin ? { origin } : {} });
  expect(fremdeHerkunft(mit('https://seite.test'), url)).toBe(false);
  expect(fremdeHerkunft(mit(), url)).toBe(false);
  for (const o of ['https://boese.test', 'http://seite.test', 'null']) expect(fremdeHerkunft(mit(o), url)).toBe(true);
});

describe('Logzeile', () => {
  it('nennt Technik, aber keine Eingaben', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Safari/604.1';
    expect(anfrageLogZeile({ code: 'abc234', ok: false, status: 400, grund: 'eingabe', dauerMs: 12.4, ua, detail: 'email\nfirma' })).toBe(
      '[anfrage] abc234 FEHLER 400 grund=eingabe 12ms iPhone/Safari (email firma)',
    );
    expect(geraetKurz(null)).toBe('?/?');
  });

  it('erzeugt Codes in der Form, die das ERP annimmt', () => {
    expect(neuerFehlercode()).toMatch(/^[a-z0-9]{6}$/);
  });
});

describe('sanitizeBeschreibungHtml', () => {
  it('entfernt Skripte, Attribute, Links und Bilder', () => {
    const boese =
      '<p onclick="x()" style="color:red">Text<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:x">Link</a></p><iframe src="//x"></iframe><svg><script>1</script></svg>';
    expect(sanitizeBeschreibungHtml(boese)).toBe('<p>TextLink</p>');
  });

  it('erkennt leeren Text aus einem Editor', () => {
    expect(hatSichtbarenText('<p>&nbsp;</p><br>')).toBe(false);
    expect(hatSichtbarenText('<p>Hallo</p>')).toBe(true);
  });
});
