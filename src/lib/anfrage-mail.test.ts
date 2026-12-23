import { expect, it } from 'vitest';
import { leseEingabe } from './anfrage-daten';
import { anfrageAlsMail } from './anfrage-mail';

it('baut eine E-Mail mit den ausgefüllten Angaben, leere Felder fehlen', () => {
  const werte: Record<string, string> = { anliegen: 'einrichtung,betreuung', gewerk: 'Metallbau', mitarbeiter: '2-5', firma: 'Muster & Söhne', vorname: 'Max', nachname: 'Mustermann', email: 'max@example.com', nachricht: 'Bitte um Rückruf.' };
  const link = new URL(anfrageAlsMail(leseEingabe((name) => werte[name] ?? ''), 'info@example.com'));
  expect(link.pathname).toBe('info@example.com');
  expect(link.searchParams.get('subject')).toBe('Anfrage: Muster & Söhne');
  const text = link.searchParams.get('body')!;
  expect(text).toContain('Anliegen: Einrichtung, Betreuung\r\nGewerk: Metallbau\r\nMitarbeiter: 2 bis 5\r\n');
  expect(text).toMatch(/\r\n\r\nBitte um Rückruf\.$/);
  expect(text).not.toMatch(/Telefon|Adresse|Heutiges/);
});
