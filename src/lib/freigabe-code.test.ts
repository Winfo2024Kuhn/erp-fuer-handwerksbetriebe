import { describe, expect, it } from 'vitest';
import {
  ANFORDERUNG_FALLBACK_ALLGEMEIN,
  ANNAHME_FALLBACK,
  CODE_FORMAT_MELDUNG,
  istCodeGueltig,
  ONLINE_GESPERRT_MELDUNG,
  resendLabel,
  saeubereCode,
  sperreSekunden,
  STANDARD_SPERRE_SEKUNDEN,
  versucheHinweis,
  werteAnnahmeMitCodeAus,
  werteCodeAnforderungAus,
} from './freigabe-code';

describe('saeubereCode', () => {
  it('entfernt Leerzeichen und Bindestriche, wie Kunden den Code abtippen', () => {
    expect(saeubereCode('123 456')).toBe('123456');
    expect(saeubereCode('123-456')).toBe('123456');
    expect(saeubereCode(' 1 2 3 4 5 6 ')).toBe('123456');
    expect(saeubereCode('123 456\n')).toBe('123456');
  });

  it('lässt nur Ziffern übrig', () => {
    expect(saeubereCode('12a456')).toBe('12456');
  });

  it('nimmt eine Zahl aus JSON an', () => {
    expect(saeubereCode(123456)).toBe('123456');
  });

  it('liefert für Fehlendes einen leeren Text', () => {
    expect(saeubereCode(undefined)).toBe('');
    expect(saeubereCode(null)).toBe('');
    expect(saeubereCode({})).toBe('');
  });
});

describe('istCodeGueltig', () => {
  it('verlangt genau sechs Ziffern', () => {
    expect(istCodeGueltig('123456')).toBe(true);
    expect(istCodeGueltig('012345')).toBe(true);
    expect(istCodeGueltig('12345')).toBe(false);
    expect(istCodeGueltig('1234567')).toBe(false);
    expect(istCodeGueltig('12345a')).toBe(false);
    expect(istCodeGueltig('')).toBe(false);
  });
});

describe('resendLabel', () => {
  it('zeigt die Restsekunden, solange die Sperre läuft', () => {
    expect(resendLabel(27)).toBe('Neuen Code anfordern (in 27 s)');
    expect(resendLabel(0.2)).toBe('Neuen Code anfordern (in 1 s)');
  });

  it('ohne Sperre nur den Text', () => {
    expect(resendLabel(0)).toBe('Neuen Code anfordern');
    expect(resendLabel(-3)).toBe('Neuen Code anfordern');
  });
});

describe('sperreSekunden', () => {
  it('übernimmt die Zahl aus der Antwort', () => {
    expect(sperreSekunden(30)).toBe(30);
    expect(sperreSekunden(12.2)).toBe(13);
    expect(sperreSekunden('45')).toBe(45);
    expect(sperreSekunden(0)).toBe(0);
  });

  it('fällt bei unbrauchbaren Werten auf den Standard zurück', () => {
    expect(sperreSekunden(undefined)).toBe(STANDARD_SPERRE_SEKUNDEN);
    expect(sperreSekunden(-1)).toBe(STANDARD_SPERRE_SEKUNDEN);
    expect(sperreSekunden('bald')).toBe(STANDARD_SPERRE_SEKUNDEN);
    expect(sperreSekunden(Number.NaN)).toBe(STANDARD_SPERRE_SEKUNDEN);
  });

  it('begrenzt auf eine Stunde', () => {
    expect(sperreSekunden(999999)).toBe(3600);
  });
});

describe('werteCodeAnforderungAus', () => {
  it('liest maskierte Adresse und Sperre aus der Erfolgsantwort', () => {
    expect(
      werteCodeAnforderungAus(200, {
        success: true,
        emailMaskiert: 'm•••@example.com',
        gueltigBis: '2026-10-11T14:35:00',
        erneutAnfordernInSekunden: 30,
      }),
    ).toEqual({
      ok: true,
      emailMaskiert: 'm•••@example.com',
      gueltigBis: '2026-10-11T14:35:00',
      sperreSekunden: 30,
    });
  });

  it('kommt ohne Adresse und Sperre aus', () => {
    expect(werteCodeAnforderungAus(200, { success: true })).toMatchObject({
      ok: true,
      emailMaskiert: null,
      sperreSekunden: STANDARD_SPERRE_SEKUNDEN,
    });
  });

  it('429: Servertext und neue Sperre, nicht endgültig', () => {
    expect(
      werteCodeAnforderungAus(429, {
        success: false,
        message: 'Bitte warten Sie noch 20 Sekunden.',
        erneutAnfordernInSekunden: 20,
      }),
    ).toEqual({
      ok: false,
      status: 429,
      fruehererCodeGilt: true,
      meldung: 'Bitte warten Sie noch 20 Sekunden.',
      sperreSekunden: 20,
      endgueltig: false,
      onlineGesperrt: false,
    });
  });

  it('429 der Website selbst sagt nichts über einen früheren Code', () => {
    expect(werteCodeAnforderungAus(429, { success: false })).toMatchObject({ ok: false, fruehererCodeGilt: false });
  });

  it('404 mit leerem Body: eigener Text, endgültig', () => {
    const r = werteCodeAnforderungAus(404, null);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.endgueltig).toBe(true);
    expect(r.meldung).toMatch(/nicht bekannt/);
    expect(r.sperreSekunden).toBeNull();
  });

  it('409 und 410 sind endgültig und zeigen den Servertext', () => {
    for (const status of [409, 410]) {
      const r = werteCodeAnforderungAus(status, { success: false, message: 'Vom Server.' });
      expect(r).toMatchObject({ ok: false, endgueltig: true, meldung: 'Vom Server.' });
    }
  });

  it('423: online gesperrt, endgültig – Servertext oder eigener Hinweis', () => {
    expect(werteCodeAnforderungAus(423, { success: false, message: 'Bitte rufen Sie an.' })).toEqual({
      ok: false,
      status: 423,
      fruehererCodeGilt: false,
      meldung: 'Bitte rufen Sie an.',
      sperreSekunden: null,
      endgueltig: true,
      onlineGesperrt: true,
    });
    expect(werteCodeAnforderungAus(423, null)).toMatchObject({ meldung: ONLINE_GESPERRT_MELDUNG });
  });

  it('502 ohne Text: allgemeiner Hinweis, erneut versuchen möglich', () => {
    expect(werteCodeAnforderungAus(502, {})).toMatchObject({
      ok: false,
      endgueltig: false,
      meldung: ANFORDERUNG_FALLBACK_ALLGEMEIN,
    });
  });

  it('success:false zählt auch bei 200 als Fehler', () => {
    expect(werteCodeAnforderungAus(200, { success: false, message: 'Nein.' })).toMatchObject({
      ok: false,
      meldung: 'Nein.',
    });
  });
});

describe('versucheHinweis', () => {
  it('Einzahl und Mehrzahl', () => {
    expect(versucheHinweis(2)).toBe('Noch 2 Versuche.');
    expect(versucheHinweis(1)).toBe('Noch 1 Versuch.');
    expect(versucheHinweis(0)).toBe('Noch 0 Versuche.');
  });

  it('ohne Zahl kein Hinweis', () => {
    expect(versucheHinweis(null)).toBeNull();
    expect(versucheHinweis(undefined)).toBeNull();
    expect(versucheHinweis(-1)).toBeNull();
  });
});

describe('werteAnnahmeMitCodeAus', () => {
  const codeFehler = (body: Record<string, unknown>, status = 422) =>
    werteAnnahmeMitCodeAus(false, status, { success: false, ...body });

  it('Erfolg', () => {
    expect(werteAnnahmeMitCodeAus(true, 200, { uuid: 'x', dokumentNummer: 'A-1' })).toEqual({
      art: 'ok',
    });
  });

  it('FALSCH: Servertext plus verbleibende Versuche, Countdown bleibt', () => {
    expect(
      codeFehler({ message: 'Der Code stimmt nicht.', codeFehler: 'FALSCH', verbleibendeVersuche: 4 }),
    ).toEqual({
      art: 'code',
      codeFehler: 'FALSCH',
      meldung: 'Der Code stimmt nicht. Noch 4 Versuche.',
      neuerCodeNoetig: false,
      neuerCodeVerschickt: false,
      emailMaskiert: null,
      sperreSekunden: null,
    });
  });

  it('FALSCH: nennt der Server die Versuche schon, wird nichts doppelt angehängt', () => {
    expect(
      codeFehler({ message: 'Falscher Code, noch 2 Versuche.', codeFehler: 'FALSCH', verbleibendeVersuche: 2 }),
    ).toMatchObject({ meldung: 'Falscher Code, noch 2 Versuche.' });
  });

  it('FALSCH ohne Zahl: nur die Meldung; ohne Text der eigene', () => {
    expect(
      codeFehler({ message: 'Der Code stimmt nicht.', codeFehler: 'FALSCH', verbleibendeVersuche: null }),
    ).toMatchObject({ meldung: 'Der Code stimmt nicht.' });
    expect(codeFehler({ codeFehler: 'FALSCH' })).toMatchObject({
      meldung: 'Der Code stimmt nicht. Bitte prüfen Sie die Ziffern.',
    });
  });

  it('NEUER_CODE_VERSCHICKT: Hinweis, neue Adresse, Countdown mit Server-Sekunden', () => {
    expect(
      codeFehler({
        message: 'Der Code wurde zu oft falsch eingegeben. Wir haben Ihnen einen neuen Code geschickt.',
        codeFehler: 'NEUER_CODE_VERSCHICKT',
        verbleibendeVersuche: null,
        emailMaskiert: ' k•••@web.de ',
        erneutAnfordernInSekunden: 30,
      }),
    ).toEqual({
      art: 'code',
      codeFehler: 'NEUER_CODE_VERSCHICKT',
      meldung: 'Der Code wurde zu oft falsch eingegeben. Wir haben Ihnen einen neuen Code geschickt.',
      neuerCodeNoetig: false,
      neuerCodeVerschickt: true,
      emailMaskiert: 'k•••@web.de',
      sperreSekunden: 30,
    });
  });

  it('NEUER_CODE_VERSCHICKT ohne Zahlen: Standardsperre, eigener Text, Adresse bleibt', () => {
    expect(codeFehler({ codeFehler: 'NEUER_CODE_VERSCHICKT', emailMaskiert: '' })).toMatchObject({
      meldung: 'Der Code wurde zu oft falsch eingegeben. Sie haben einen neuen Code per E-Mail bekommen.',
      emailMaskiert: null,
      sperreSekunden: STANDARD_SPERRE_SEKUNDEN,
    });
  });

  it('GESPERRT mit Sekunden: Countdown damit; ohne: Knopf sofort frei', () => {
    expect(
      codeFehler({ message: 'Gesperrt.', codeFehler: 'GESPERRT', verbleibendeVersuche: null, erneutAnfordernInSekunden: 12 }),
    ).toEqual({
      art: 'code',
      codeFehler: 'GESPERRT',
      meldung: 'Gesperrt.',
      neuerCodeNoetig: true,
      neuerCodeVerschickt: false,
      emailMaskiert: null,
      sperreSekunden: 12,
    });
    expect(codeFehler({ codeFehler: 'GESPERRT', verbleibendeVersuche: null })).toMatchObject({
      sperreSekunden: 0,
      meldung: 'Der Code wurde zu oft falsch eingegeben. Bitte fordern Sie einen neuen Code an.',
    });
  });

  it.each(['ABGELAUFEN', 'NICHT_ANGEFORDERT'] as const)(
    '%s verlangt einen neuen Code, Countdown läuft weiter',
    (art) => {
      expect(codeFehler({ message: 'Text.', codeFehler: art, erneutAnfordernInSekunden: 99 })).toEqual({
        art: 'code',
        codeFehler: art,
        meldung: 'Text.',
        neuerCodeNoetig: true,
        neuerCodeVerschickt: false,
        emailMaskiert: null,
        sperreSekunden: null,
      });
    },
  );

  it('Eigene Texte, wenn der Server keine schickt', () => {
    expect(codeFehler({ codeFehler: 'ABGELAUFEN' })).toMatchObject({ meldung: expect.stringMatching(/abgelaufen/) });
    expect(codeFehler({ codeFehler: 'NICHT_ANGEFORDERT' })).toMatchObject({
      meldung: expect.stringMatching(/kein gültiger Code/),
    });
  });

  it('ONLINE_GESPERRT: eigene Art, Servertext oder Hinweis mit Telefonnummer', () => {
    expect(
      codeFehler({ message: 'Bitte rufen Sie uns an.', codeFehler: 'ONLINE_GESPERRT', verbleibendeVersuche: null }),
    ).toEqual({ art: 'online-gesperrt', meldung: 'Bitte rufen Sie uns an.' });
    expect(codeFehler({ codeFehler: 'ONLINE_GESPERRT' })).toEqual({
      art: 'online-gesperrt',
      meldung: ONLINE_GESPERRT_MELDUNG,
    });
  });

  it('FORMAT aus der Proxy-Route bleibt im Fenster', () => {
    expect(codeFehler({ message: CODE_FORMAT_MELDUNG, codeFehler: 'FORMAT' }, 400)).toEqual({
      art: 'code',
      codeFehler: 'FORMAT',
      meldung: CODE_FORMAT_MELDUNG,
      neuerCodeNoetig: false,
      neuerCodeVerschickt: false,
      emailMaskiert: null,
      sperreSekunden: null,
    });
  });

  it('422 ohne bekannte Art gilt trotzdem als falscher Code', () => {
    expect(codeFehler({ codeFehler: 'UNBEKANNT' })).toMatchObject({ art: 'code', codeFehler: 'FALSCH' });
    expect(werteAnnahmeMitCodeAus(false, 422, null)).toMatchObject({ art: 'code', codeFehler: 'FALSCH' });
  });

  it('Andere Fehler gehören zum Formular – Servertext bevorzugt', () => {
    expect(codeFehler({ message: 'Bitte wählen Sie eine Variante in „Betreuung“.' }, 400)).toEqual({
      art: 'formular',
      meldung: 'Bitte wählen Sie eine Variante in „Betreuung“.',
    });
    expect(werteAnnahmeMitCodeAus(false, 410, null)).toMatchObject({ art: 'formular', meldung: expect.stringContaining('nicht mehr offen') });
    expect(werteAnnahmeMitCodeAus(false, 502, null)).toEqual({ art: 'formular', meldung: ANNAHME_FALLBACK });
    expect(werteAnnahmeMitCodeAus(true, 200, { success: false })).toEqual({
      art: 'formular',
      meldung: ANNAHME_FALLBACK,
    });
  });
});
