import { describe, expect, it } from 'vitest';
import {
  BESTAETIGUNG_TEXT,
  BESTAETIGUNG_TEXT_NACH,
  BESTAETIGUNG_TEXT_VOR,
  DATENSCHUTZ_STAND,
  DOKUMENT_LABEL_ERSATZ,
  DOKUMENT_LABEL_MAX,
  KNOPF_TEXT,
  bereinigeDokumentLabel,
  formatiereStand,
} from './freigabe-recht';

describe('formatiereStand', () => {
  it('schreibt ein ISO-Datum deutsch', () => {
    expect(formatiereStand('2026-10-13')).toBe('13.10.2026');
  });

  it('haelt fuehrende Nullen', () => {
    expect(formatiereStand('2027-01-05')).toBe('05.01.2027');
  });

  it('laesst Unbrauchbares unveraendert', () => {
    expect(formatiereStand('13.10.2026')).toBe('13.10.2026');
    expect(formatiereStand('')).toBe('');
  });

  it('der hinterlegte Stand ist ein gueltiges ISO-Datum', () => {
    expect(DATENSCHUTZ_STAND).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatiereStand(DATENSCHUTZ_STAND)).not.toBe(DATENSCHUTZ_STAND);
  });
});

describe('Wortlaute', () => {
  it('der auslösende Knopf nennt die Zahlungspflicht', () => {
    expect(KNOPF_TEXT).toBe('Zahlungspflichtig beauftragen');
  });

  it('setzt die Bestaetigung aus den Teilen zusammen, die die Seite rendert', () => {
    expect(BESTAETIGUNG_TEXT('Angebot 2026-0123')).toBe(
      `${BESTAETIGUNG_TEXT_VOR}Angebot 2026-0123${BESTAETIGUNG_TEXT_NACH}`,
    );
    expect(BESTAETIGUNG_TEXT('Angebot 2026-0123')).toBe(
      'Ich beauftrage Angebot 2026-0123 verbindlich und zahlungspflichtig für meinen Betrieb.',
    );
  });
});

describe('bereinigeDokumentLabel', () => {
  it('trimmt und zieht Leerraum zusammen', () => {
    expect(bereinigeDokumentLabel('  Angebot \n 2026-0123  ')).toBe('Angebot 2026-0123');
  });

  it('kuerzt auf die Hoechstlaenge', () => {
    expect(bereinigeDokumentLabel('x'.repeat(500))).toHaveLength(DOKUMENT_LABEL_MAX);
  });

  it.each([
    ['fehlt', undefined],
    ['leer', ''],
    ['nur Leerraum', '   '],
    ['keine Zeichenkette', 42],
  ])('faellt auf den Ersatz zurueck, wenn das Label %s', (_fall, wert) => {
    expect(bereinigeDokumentLabel(wert)).toBe(DOKUMENT_LABEL_ERSATZ);
  });
});
