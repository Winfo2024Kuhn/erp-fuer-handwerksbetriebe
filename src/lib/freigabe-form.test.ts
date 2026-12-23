// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { leistenText, offenePunkte } from './freigabe-form';

let form: HTMLFormElement;
const feld = (name: string) => form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

beforeEach(() => {
  document.body.innerHTML = `<form>
    <input name="vorname"><input name="nachname">
    <input type="checkbox" name="bestaetigung" required>
  </form><input type="radio" id="variante">`;
  form = document.querySelector('form')!;
});

describe('offenePunkte', () => {
  it('nennt alles Offene in der Reihenfolge der Seite, Varianten zuerst', () => {
    const variante = document.querySelector<HTMLInputElement>('#variante')!;
    expect(offenePunkte(form, [variante]).map((p) => p.feld)).toEqual([variante, feld('vorname'), feld('nachname'), feld('bestaetigung')]);
  });

  it('ein einzelner Buchstabe ist kein Name', () => {
    feld('vorname').value = ' M ';
    expect(offenePunkte(form)[0].feld).toBe(feld('vorname'));
  });

  it('ist mit Namen und Pflicht-Häkchen vollständig', () => {
    feld('vorname').value = 'Max';
    feld('nachname').value = 'Mustermann';
    feld('bestaetigung').checked = true;
    expect(offenePunkte(form)).toEqual([]);
    expect(leistenText(true)).toBe('Weiter zur Bestätigung');
  });
});
