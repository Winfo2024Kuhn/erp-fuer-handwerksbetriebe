import { describe, expect, it } from 'vitest';
import { ARBEITSGAENGE, BREITE, STUNDENSATZ, alsEuro, alsMeter, alsStunden, kalkuliere, rasteEin } from './kalkulation';

describe('kalkuliere', () => {
  it('trifft bei der Ausgangsbreite den Demo-Auftrag', () => {
    const k = kalkuliere(BREITE.start);
    expect(k.gaenge).toEqual([
      { name: 'Fertigung', stunden: 38 },
      { name: 'Montage', stunden: 24 },
      { name: 'Planung', stunden: 6 },
    ]);
    expect(k.stunden).toBe(68);
    expect(k.arbeitskosten).toBe(4420);
    expect(k.material).toBe(3215.4);
    expect(k.summe).toBe(7635.4);
  });

  it('rechnet je Meter nur die Meterzeit dazu, nicht die Grundzeit', () => {
    const [a, b] = [kalkuliere(3), kalkuliere(4)];
    const jeMeter = ARBEITSGAENGE.reduce((s, g) => s + g.jeMeter, 0);
    expect(b.stunden - a.stunden).toBe(jeMeter);
    expect(b.arbeitskosten - a.arbeitskosten).toBe(jeMeter * STUNDENSATZ);
  });

  it('bleibt bei jeder Rasterung in sich stimmig', () => {
    for (let mm = BREITE.min * 10; mm <= BREITE.max * 10; mm++) {
      const k = kalkuliere(mm / 10);
      expect(k.gaenge.reduce((s, g) => s + g.stunden, 0)).toBeCloseTo(k.stunden, 6);
      expect(k.stunden * STUNDENSATZ).toBeCloseTo(k.arbeitskosten, 6);
      expect(k.arbeitskosten + k.material).toBeCloseTo(k.summe, 6);
    }
  });

  it('hält sich an die Grenzen und rastet auf 10 cm ein', () => {
    expect(rasteEin(99)).toBe(BREITE.max);
    expect(rasteEin(-1)).toBe(BREITE.min);
    expect(rasteEin(4.04)).toBe(4);
    expect(rasteEin(4.06)).toBe(4.1);
  });
});

describe('Anzeige', () => {
  it('schreibt Zahlen deutsch', () => {
    expect(alsEuro(7635.4)).toBe('7.635,40\u00a0€');
    expect(alsStunden(38)).toBe('38\u00a0h');
    expect(alsStunden(38.6)).toBe('38,6\u00a0h');
    expect(alsMeter(4)).toBe('4,0\u00a0m');
  });
});
