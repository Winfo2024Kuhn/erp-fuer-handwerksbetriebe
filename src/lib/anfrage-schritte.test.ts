import { describe, expect, it } from 'vitest';
import { FELDER } from './anfrage-daten';
import { ersterOffenerSchritt, fehlerImSchritt, SCHRITTE, schrittVon } from './anfrage-schritte';
import { GEWERKE, sucheGewerke } from './gewerke';
import { KOEDER } from './spamschutz';
import { trefferTeile } from './suchtext';

describe('Schritte', () => {
  it('enthalten jedes Feld genau einmal, in derselben Reihenfolge wie die Prüfung', () => {
    expect(SCHRITTE.flatMap((s) => s.felder)).toEqual([...FELDER]);
  });

  it('ordnen Fehler ihrem Schritt zu', () => {
    const fehler = { email: 'x', ort: 'y' };
    expect(schrittVon('email')).toBe(3);
    expect(fehlerImSchritt(fehler, 3)).toEqual({ email: 'x' });
    expect(ersterOffenerSchritt(fehler)).toBe(3);
    expect(ersterOffenerSchritt({})).toBe(4);
  });
});

it('der Name des Köderfelds passt zu keinem Muster fürs automatische Ausfüllen', () => {
  expect(KOEDER).not.toMatch(/name|firma|company|organi[sz]ation|mail|tel|phone|mobil|fax|stra|str|addr|adress|zusatz|plz|post|zip|ort|city|stadt|land|country|state|region|title|anrede|geb|birth|card|karte|url|web|user|pass|code|otp/i);
});

describe('sucheGewerke', () => {
  it('ohne Text die ganze Liste, Metallbauer vorn, danach alphabetisch', () => {
    expect(sucheGewerke(' ')).toEqual([...GEWERKE]);
    const [erstes, ...rest] = GEWERKE;
    expect(erstes).toBe('Metallbauer');
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b, 'de')));
  });

  it.each([
    ['METALL', 'Metallbauer'],
    ['Metallbau', 'Metallbauer'],
    ['Metallbauer', 'Metallbauer'],
    ['Schlosser', 'Metallbauer'],
    ['Elektriker', 'Elektro'],
    ['Treppenbauer', 'Treppenbau'],
    ['Zimmerer', 'Zimmerei'],
    ['baeck', 'Bäckerei'],
    ['Bäck', 'Bäckerei'],
    ['strassen', 'Straßen- und Tiefbau'],
    ['tisch', 'Schreinerei / Tischlerei'],
    ['tiefbau', 'Straßen- und Tiefbau'],
  ])('%j findet zuerst %j', (text, gewerk) => expect(sucheGewerke(text)[0]).toBe(gewerk));

  it('stellt Wortanfänge vor Treffer mitten im Wort', () => {
    const treffer = sucheGewerke('bau');
    expect(treffer[0]).toBe('Bauunternehmen');
    expect(treffer).toContain('Metallbauer');
    expect(sucheGewerke('Drohnenflug')).toEqual([]);
  });
});

describe('trefferTeile', () => {
  it.each([
    ['Bäckerei', 'baeck', ['', 'Bäck', 'erei']],
    ['Straßen- und Tiefbau', 'tief', ['Straßen- und ', 'Tief', 'bau']],
    ['Musterstraße 5', 'musterstr 5', ['', 'Musterstr', 'aße 5']],
    ['Metallbau', '', ['Metallbau', '', '']],
    ['Metallbau', 'xy', ['Metallbau', '', '']],
  ])('%j mit %j', (text, eingabe, teile) => expect(trefferTeile(text, eingabe)).toEqual(teile));
});
