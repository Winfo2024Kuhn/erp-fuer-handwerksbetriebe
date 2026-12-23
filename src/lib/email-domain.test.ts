// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { type DnsAbfrage, domainNormalisieren, emailDomain, mailDomainPruefer } from './email-domain';

const dnsFehler = (code: string) => Object.assign(new Error(code), { code });

function dns(teil: Partial<DnsAbfrage>): DnsAbfrage {
  return {
    resolveMx: vi.fn(async () => { throw dnsFehler('ENODATA'); }),
    resolve4: vi.fn(async () => { throw dnsFehler('ENODATA'); }),
    resolve6: vi.fn(async () => { throw dnsFehler('ENODATA'); }),
    ...teil,
  };
}

describe('mailDomainPruefer', () => {
  it('MX vorhanden → nimmt Mails an', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolveMx: async () => [{ exchange: 'mx.example.net', priority: 10 }] }) });
    expect(await pruefen('example.com')).toEqual({ ergebnis: 'mail' });
  });

  it('kein MX, aber A-Eintrag → nimmt Mails an (implizites MX)', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolve4: async () => ['203.0.113.5'] }) });
    expect(await pruefen('firma.de')).toEqual({ ergebnis: 'mail' });
  });

  it('kein MX, nur AAAA → nimmt Mails an', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolve6: async () => ['2001:db8::1'] }) });
    expect(await pruefen('firma.de')).toEqual({ ergebnis: 'mail' });
  });

  it('Null-MX (RFC 7505) → nimmt keine Mails an', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolveMx: async () => [{ exchange: '', priority: 0 }] }) });
    expect(await pruefen('example.com')).toEqual({ ergebnis: 'keine_mail' });
  });

  it('Domain gibt es nicht (NXDOMAIN) → keine Mails, ohne A/AAAA noch zu fragen', async () => {
    const d = dns({ resolveMx: async () => { throw dnsFehler('ENOTFOUND'); } });
    const pruefen = mailDomainPruefer({ dns: d });
    expect(await pruefen('gmail.comj')).toEqual({ ergebnis: 'keine_mail' });
    expect(d.resolve4).not.toHaveBeenCalled();
  });

  it('weder MX noch A noch AAAA → keine Mails', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({}) });
    expect(await pruefen('leer.de')).toEqual({ ergebnis: 'keine_mail' });
  });

  it('Zeitüberschreitung → unklar, Anfrage geht durch', async () => {
    vi.useFakeTimers();
    try {
      const pruefen = mailDomainPruefer({ timeoutMs: 2000, dns: dns({ resolveMx: () => new Promise(() => {}) }) });
      const erg = pruefen('langsam.de');
      await vi.advanceTimersByTimeAsync(2000);
      expect(await erg).toEqual({ ergebnis: 'unklar', fehler: 'ETIMEOUT' });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['ETIMEOUT', 'ESERVFAIL', 'ECONNREFUSED'])('DNS-Fehler %s beim MX → unklar', async (code) => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolveMx: async () => { throw dnsFehler(code); } }) });
    expect(await pruefen('x.de')).toEqual({ ergebnis: 'unklar', fehler: `mx:${code}` });
  });

  it('kein MX und A-Abfrage scheitert → unklar statt „keine Mails“', async () => {
    const pruefen = mailDomainPruefer({ dns: dns({ resolve4: async () => { throw dnsFehler('ESERVFAIL'); } }) });
    expect(await pruefen('x.de')).toEqual({ ergebnis: 'unklar', fehler: 'a:ESERVFAIL' });
  });

  it('merkt eindeutige Antworten, fragt bei „unklar“ neu', async () => {
    let t = 0;
    const resolveMx = vi.fn(async () => [{ exchange: 'mx.web.de', priority: 10 }]);
    const pruefen = mailDomainPruefer({ dns: dns({ resolveMx }), cacheMs: 1000, now: () => t });
    await pruefen('web.de');
    await pruefen('web.de');
    expect(resolveMx).toHaveBeenCalledTimes(1);
    t = 1001;
    await pruefen('web.de');
    expect(resolveMx).toHaveBeenCalledTimes(2);

    const wackelig = vi.fn(async () => { throw dnsFehler('ESERVFAIL'); });
    const pruefen2 = mailDomainPruefer({ dns: dns({ resolveMx: wackelig }) });
    await pruefen2('x.de');
    await pruefen2('x.de');
    expect(wackelig).toHaveBeenCalledTimes(2);
  });
});

describe('emailDomain / domainNormalisieren', () => {
  it('nimmt die Domain hinter dem letzten @, klein und als ASCII', () => {
    expect(emailDomain('Erika@EXAMPLE.COM ')).toBe('example.com');
    expect(emailDomain('erika@müller-bau.de')).toBe('xn--mller-bau-q9a.de');
    expect(emailDomain('erika@gmail.com.')).toBe('gmail.com');
  });

  it.each([undefined, 42, '', 'erika', '@example.com', 'erika@localhost', 'erika@gm ail.com', 'erika@-x.de'])('Unsinn → null (%j)', (wert) => {
    expect(emailDomain(wert)).toBeNull();
  });

  it('zu lange Domain → null', () => {
    expect(domainNormalisieren(`${'a'.repeat(60)}.`.repeat(5) + 'de')).toBeNull();
  });
});
