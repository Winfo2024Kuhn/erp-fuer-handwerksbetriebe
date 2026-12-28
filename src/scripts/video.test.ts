import { describe, expect, it } from 'vitest';
import { waehleFilm } from './video';

const breiten = [480, 780, 1170];

describe('waehleFilm', () => {
  it('nimmt die kleinste Breite, die jeden Bildpunkt füllt', () => {
    expect(waehleFilm('/f', breiten, 226, true)).toBe('/f-480.av1.mp4');
    expect(waehleFilm('/f', breiten, 560, true)).toBe('/f-780.av1.mp4');
    expect(waehleFilm('/f', breiten, 870, false)).toBe('/f-1170.h264.mp4');
  });
  it('bleibt bei der größten Breite, wenn keine reicht', () => {
    expect(waehleFilm('/f', breiten, 2000, false)).toBe('/f-1170.h264.mp4');
  });
});
