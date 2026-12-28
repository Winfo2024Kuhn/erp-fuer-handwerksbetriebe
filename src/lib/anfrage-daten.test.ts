import { describe, expect, it } from 'vitest';
import {
  emailMitAsciiDomain,
  ANLIEGEN,
  baueErpAnfrage,
  EMAIL_UNGUELTIG,
  ERP_NACHRICHT_MAX,
  ERP_SERVICE_MAX,
  fehlerAusErp,
  LAENGE,
  leseEingabe,
  leseFormularEingabe,
  pruefeEingabe,
  type AnfrageEingabe,
} from './anfrage-daten';

const gut: AnfrageEingabe = {
  anliegen: 'einrichtung',
  gewerk: 'Metallbau',
  mitarbeiter: '6-15',
  programm: 'Excel',
  nachricht: 'Wir möchten umsteigen.',
  vorname: 'Max',
  nachname: 'Mustermann',
  firma: 'Mustermann Metallbau',
  email: 'max.mustermann@example.com',
  telefon: '',
  strasse: '',
  plz: '',
  ort: '',
  datenschutz: 'ja',
};
const nachweis = { ip: '203.0.113.7', datenschutzStand: '2026-12-23' };

describe('pruefeEingabe', () => {
  it('lässt eine vollständige Eingabe durch; Programm, Nachricht, Adresse und Telefon sind freiwillig', () => {
    expect(pruefeEingabe({ ...gut, programm: '', nachricht: '' })).toEqual({});
  });

  it('meldet jedes leere Pflichtfeld einzeln', () => {
    const leer = Object.fromEntries(Object.keys(gut).map((k) => [k, ''])) as AnfrageEingabe;
    expect(Object.keys(pruefeEingabe(leer)).sort()).toEqual(
      ['anliegen', 'datenschutz', 'email', 'firma', 'gewerk', 'mitarbeiter', 'nachname', 'vorname'],
    );
  });

  it('will bei „Sonstiges“ eine Nachricht', () => {
    expect(Object.keys(pruefeEingabe({ ...gut, anliegen: 'sonstiges', nachricht: '' }))).toEqual(['nachricht']);
  });

  it.each([
    [{ strasse: 'Musterstraße 5' }, []],
    [{ ort: 'Würzburg' }, []],
    [{ plz: '1010', ort: 'Wien' }, []],
    [{ plz: '97070' }, ['ort']],
    [{ plz: '970', ort: 'Würzburg' }, ['plz']],
  ])('Adresse %j: Fehler an %j', (adresse, felder) => expect(Object.keys(pruefeEingabe({ ...gut, ...adresse }))).toEqual(felder));

  it.each(['max', 'max@example', 'max@@example.com', 'max mustermann@example.com', 'max@example.', '<x@example.com>'])(
    'lehnt die Adresse %j ab',
    (email) => expect(pruefeEingabe({ ...gut, email })).toEqual({ email: EMAIL_UNGUELTIG }),
  );

  it('nimmt nur bekannte Auswahlwerte an, auch keine geerbten Namen', () => {
    expect(Object.keys(pruefeEingabe({ ...gut, anliegen: 'toString', mitarbeiter: '999' }))).toEqual(['anliegen', 'mitarbeiter']);
    expect(pruefeEingabe({ ...gut, datenschutz: 'nein' })).toHaveProperty('datenschutz');
  });

  it('begrenzt die Länge', () => {
    expect(pruefeEingabe({ ...gut, nachricht: 'x'.repeat(LAENGE.nachricht + 1) }).nachricht).toContain('4000');
  });
});

describe('mehrere Anliegen', () => {
  const service = (anliegen: string) => baueErpAnfrage({ ...gut, anliegen }, nachweis).serviceTyp;

  it('liest alle angekreuzten Werte und gibt sie gemeinsam ans ERP', () => {
    const daten = new FormData();
    for (const wert of ['einrichtung', 'betreuung', 'anpassung']) daten.append('anliegen', wert);
    const { anliegen } = leseFormularEingabe(daten);
    expect(pruefeEingabe({ ...gut, anliegen })).toEqual({});
    expect(service(anliegen)).toBe('Einrichtung, Betreuung, Anpassung');
  });

  it('kürzt zu viele Anliegen auf die Länge des ERP und nennt alle in der Nachricht', () => {
    const { serviceTyp, nachricht } = baueErpAnfrage({ ...gut, anliegen: Object.keys(ANLIEGEN).join(',') }, nachweis);
    expect(serviceTyp).toBe('Demo-Zugang, Einrichtung, Betreuung u. a.');
    expect(serviceTyp.length).toBeLessThanOrEqual(ERP_SERVICE_MAX);
    expect(nachricht).toContain(`Anliegen: ${Object.values(ANLIEGEN).join(', ')}\n`);
  });

  it('gibt die Bitte um einen Demo-Zugang ans ERP, ohne die Nachricht zu verlangen', () => {
    expect(pruefeEingabe({ ...gut, anliegen: 'demo', nachricht: '' })).toEqual({});
    expect(service('demo')).toBe('Demo-Zugang');
    expect(baueErpAnfrage({ ...gut, anliegen: 'demo' }, nachweis).nachricht).not.toContain('Anliegen:');
  });

  it('will die Nachricht auch, wenn „Sonstiges“ nur eines von mehreren ist', () => {
    expect(Object.keys(pruefeEingabe({ ...gut, anliegen: 'betreuung,sonstiges', nachricht: '' }))).toEqual(['nachricht']);
  });

  it.each(['einrichtung,quatsch', ',', ''])('lehnt %j ab', (anliegen) => {
    expect(Object.keys(pruefeEingabe({ ...gut, anliegen }))).toEqual(['anliegen']);
  });
});

describe('leseEingabe', () => {
  it('macht einzeilige Felder einzeilig und behält Absätze in der Nachricht', () => {
    const e = leseEingabe((name) => (name === 'nachricht' ? ' a\r\n\r\nb\u0000 ' : ' Max\nBcc: x\u0007 '));
    expect(e.nachricht).toBe('a\n\nb');
    expect(e.vorname).toBe('Max Bcc: x');
  });

  it.each([['D-97070', '97070'], ['A 1010', '1010'], ['CH-8001', '8001'], ['97070', '97070'], ['abc', 'abc']])('Postleitzahl %j → %j', (roh, plz) => {
    expect(leseEingabe((name) => (name === 'plz' ? roh : '')).plz).toBe(plz);
  });
});

describe('baueErpAnfrage', () => {
  it('stellt Gewerk, Betriebsgröße und Programm vor die Nachricht', () => {
    expect(baueErpAnfrage(gut, nachweis)).toEqual({
      serviceTyp: 'Einrichtung',
      projektarten: ['Metallbau', '6 bis 15 Mitarbeiter'],
      nachricht: 'Gewerk: Metallbau\nBetriebsgröße: 6 bis 15 Mitarbeiter\nHeute im Einsatz: Excel\n\nWir möchten umsteigen.',
      vorname: 'Max',
      nachname: 'Mustermann',
      email: 'max.mustermann@example.com',
      kundenart: 'FIRMA',
      firmenname: 'Mustermann Metallbau',
      datenschutzAkzeptiert: true,
      consentIp: '203.0.113.7',
      datenschutzVersion: '2026-12-23',
    });
  });

  it('lässt freiwillige Angaben weg, wenn sie leer sind', () => {
    const a = baueErpAnfrage({ ...gut, programm: '' }, nachweis);
    expect(a.nachricht).not.toContain('Heute im Einsatz');
    expect(a).not.toHaveProperty('telefon');
    expect(a).not.toHaveProperty('rechnungsAnschrift');
    expect(baueErpAnfrage({ ...gut, programm: '', nachricht: '' }, nachweis).nachricht).toBe('Gewerk: Metallbau\nBetriebsgröße: 6 bis 15 Mitarbeiter');
  });

  // Dieselbe Zerlegung wie AnfrageFunnelAdresse.parse im ERP.
  const wieErp = (anschrift: string) => {
    const komma = anschrift.indexOf(',');
    if (komma < 0) return [anschrift.trim(), '', ''];
    const rest = anschrift.slice(komma + 1).trim();
    const m = /^(\d{4,5}) (.+)$/.exec(rest);
    return [anschrift.slice(0, komma).trim(), m?.[1] ?? '', m?.[2] ?? rest];
  };
  it.each([
    [['Musterstraße 5', '97070', 'Würzburg'], ['Musterstraße 5', '97070', 'Würzburg']],
    [['Hof 3, Halle 2', '97070', 'Bad Beispiel'], ['Hof 3 Halle 2', '97070', 'Bad Beispiel']],
    [['Musterstraße 5', '', 'Bad Beispiel'], ['Musterstraße 5', '', 'Bad Beispiel']],
    [['', '97070', 'Würzburg'], ['', '97070', 'Würzburg']],
    [['Musterstraße 5, 97070 Würzburg', '', ''], ['Musterstraße 5', '97070', 'Würzburg']],
    [['Musterstraße 5', '', ''], ['Musterstraße 5', '', '']],
  ])('Adresse %j kommt im ERP als %j an', ([strasse, plz, ort], erwartet) => {
    expect(wieErp(baueErpAnfrage({ ...gut, strasse, plz, ort }, nachweis).rechnungsAnschrift!)).toEqual(erwartet);
  });

  it('hält die 500 Zeichen des ERP für die Adresse ein', () => {
    const lang = { ...gut, strasse: 's'.repeat(LAENGE.strasse), plz: '97070', ort: 'o'.repeat(LAENGE.ort) };
    expect(baueErpAnfrage(lang, nachweis).rechnungsAnschrift!.length).toBeLessThanOrEqual(500);
  });

  it('bleibt mit den längsten erlaubten Angaben unter der Grenze des ERP, ohne zu kürzen', () => {
    const lang = { ...gut, gewerk: 'g'.repeat(LAENGE.gewerk), programm: 'p'.repeat(LAENGE.programm), nachricht: 'n'.repeat(LAENGE.nachricht) };
    const { nachricht } = baueErpAnfrage(lang, nachweis);
    expect(nachricht.length).toBeLessThan(ERP_NACHRICHT_MAX);
    expect(nachricht.endsWith(lang.nachricht)).toBe(true);
  });
});

describe('emailMitAsciiDomain', () => {
  it.each([
    ['max@müller.example', 'max@xn--mller-kva.example'],
    ['max@firma.example', 'max@firma.example'],
    ['ohne-domain@', 'ohne-domain@'],
    ['kein-at', 'kein-at'],
  ])('%j → %j', (ein, aus) => expect(emailMitAsciiDomain(ein)).toBe(aus));
});

describe('fehlerAusErp', () => {
  it('ordnet ERP-Felder den eigenen zu und übergeht Unbekanntes', () => {
    expect(Object.keys(fehlerAusErp(['firmennameAngegeben', 'projektarten[0]', 'intern', 7]))).toEqual(['firma', 'gewerk']);
    expect(fehlerAusErp(['email'])).toEqual({ email: EMAIL_UNGUELTIG });
    expect(fehlerAusErp(undefined)).toEqual({});
  });
});
