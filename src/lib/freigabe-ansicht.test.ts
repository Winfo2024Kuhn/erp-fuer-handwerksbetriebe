import { describe, expect, it } from 'vitest';
import { baueAnsicht as mockDto, uuidFuer } from '../../e2e/mock-daten.mjs';
import { alsDatenskript, baueAnsicht, dokumentLabel, ersterText, formatiereZeitpunkt, rechenDaten, weistSteuerAus } from './freigabe-ansicht';
import type { FreigabeDto } from './freigabe-laden';

const dto = (fall: string) => mockDto(uuidFuer(fall), { status: 'PENDING', akzeptiertAm: null }) as unknown as FreigabeDto;

describe('formatiereZeitpunkt', () => {
  it('übernimmt die deutsche Ortszeit des ERP unverändert', () => {
    expect(formatiereZeitpunkt('2026-12-31T23:59:59')).toBe('31.12.2026');
    expect(formatiereZeitpunkt('2026-12-20T14:35:10.123', true)).toBe('20.12.2026, 14:35');
    expect(formatiereZeitpunkt(null)).toBeNull();
    expect(formatiereZeitpunkt('Unsinn')).toBeNull();
  });
});

it('dokumentLabel passt zu dem, was das ERP im Bestätigungssatz sucht', () => {
  expect(dokumentLabel({ dokumentArt: 'Angebot', dokumentNummer: 'AN-1' })).toBe('Angebot AN-1');
  expect(dokumentLabel({ dokumentArt: null, dokumentNummer: null })).toBe('Angebot');
});

it('weistSteuerAus: 0 und fehlend heißen § 19 UStG', () => {
  expect([0, null, undefined, 19].map(weistSteuerAus)).toEqual([false, false, false, true]);
});

it('ersterText überspringt leere Editor-Texte und bereinigt', () => {
  expect(ersterText(null, '<p>&nbsp;</p>', '<p onclick="x">Hallo</p>', 'egal')).toBe('<p>Hallo</p>');
  expect(ersterText('', null)).toBeNull();
});

describe('baueAnsicht', () => {
  it('§ 19: Gesamtbetrag gleich Summe, keine Steuer', () => {
    const a = baueAnsicht(dto('offen'));
    expect(a.betrag).toMatch(/^2\.560,00\s€$/);
    expect(a.summe.steuer).toBe(0);
    expect(a).toMatchObject({ kunde: 'Max Mustermann', projekt: 'Einrichtung Handwerkerprogramm', mitWahl: false, wahlHinweis: null });
  });

  it('Pauschalrabatt und Steuer', () => {
    const { summe, betrag } = baueAnsicht(dto('rabatt'));
    expect(betrag).toMatch(/^2\.821,73\s€$/);
    expect(summe.rabatt).toMatchObject({ prozent: 5, zwischensumme: 2496 });
    expect(summe.rabatt!.betrag).toBeCloseTo(124.8);
  });

  it('Varianten: Betrag ist vorläufig, der Hinweis erklärt beide Arten', () => {
    const a = baueAnsicht(dto('auswahl'));
    expect(a.variantenOffen).toBe(true);
    expect(a.wahlHinweis).toMatch(/genau eine.*Zusätzliche Leistungen/);
  });

  it('ohne Positionen gilt der Betrag des Dokuments', () => {
    const a = baueAnsicht(dto('nur-pdf'));
    expect(a.mitPositionen).toBe(false);
    expect(a.betrag).toMatch(/^2\.560,00\s€$/);
  });
});

describe('Daten für den Browser', () => {
  it('enthalten nur wählbare Positionen und keine internen Kurztexte', () => {
    const text = JSON.stringify(rechenDaten(dto('auswahl')));
    expect(text).not.toContain('INTERN');
    expect(text).not.toContain('Einrichtung');
    expect(rechenDaten(dto('auswahl')).positionen.map((p) => p.blockId)).toEqual(['blk-3', 'blk-4', 'blk-5']);
  });

  it('können das Skript nicht beenden', () => {
    expect(alsDatenskript({ a: '</script><script>' })).not.toContain('<');
    expect(JSON.parse(alsDatenskript({ a: '</script>' }))).toEqual({ a: '</script>' });
  });
});
