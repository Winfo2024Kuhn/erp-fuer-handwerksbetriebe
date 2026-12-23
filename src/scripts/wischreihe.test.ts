import { describe, expect, it } from 'vitest';
import { aktivesFeld, blockLage, naechsteLage } from './wischreihe-lage';

const lagen = [0, 300, 600, 900];

describe('aktivesFeld', () => {
  it('nimmt das nächstgelegene Feld', () => {
    expect(aktivesFeld(0, lagen, 850)).toBe(0);
    expect(aktivesFeld(140, lagen, 850)).toBe(0);
    expect(aktivesFeld(160, lagen, 850)).toBe(1);
  });
  it('zeigt am Anschlag das letzte Feld, auch wenn es nicht bis an den Rand kommt', () => {
    expect(aktivesFeld(700, lagen, 700)).toBe(3);
  });
  it('bleibt beim ersten Feld, wenn es nichts zu wischen gibt', () => {
    expect(aktivesFeld(0, lagen, 0)).toBe(0);
  });
});

describe('naechsteLage', () => {
  it('geht ein Feld weiter und zurück', () => {
    expect(naechsteLage(300, lagen, 850, 1)).toBe(600);
    expect(naechsteLage(300, lagen, 850, -1)).toBe(0);
  });
  it('überspringt die Lage, auf der es fast schon steht', () => {
    expect(naechsteLage(299.5, lagen, 850, 1)).toBe(600);
  });
  it('fährt nie über den Anschlag', () => {
    expect(naechsteLage(600, lagen, 850, 1)).toBe(850);
    expect(naechsteLage(0, lagen, 850, -1)).toBe(0);
  });
});

describe('blockLage', () => {
  it('füllt die Schiene, wenn alles zu sehen ist', () => {
    expect(blockLage(0, 400, 400)).toEqual({ breite: 100, versatz: 0 });
  });
  it('steht am Ende bündig rechts', () => {
    const { breite, versatz } = blockLage(1200, 400, 1600);
    expect(breite).toBe(25);
    expect((breite * versatz) / 100 + breite).toBe(100);
  });
  it('bleibt beim Überziehen auf der Schiene', () => {
    expect(blockLage(-50, 400, 1600).versatz).toBe(0);
  });
});
