// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adressfeld } from './adressfeld';

const ADRESSEN = [
  { strasse: 'Musterstraße', hausnummer: '5', plz: '97070', ort: 'Würzburg' },
  { strasse: 'Musterstraße', hausnummer: '', plz: '1010', ort: 'Wien' },
];
let form: HTMLFormElement;
let abruf: ReturnType<typeof vi.fn>;
const feld = (id: string) => document.querySelector<HTMLInputElement>(`#${id}`)!;
const offen = () => !document.querySelector<HTMLElement>('.kombi-auswahl')!.hidden;
const eintraege = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const taste = (key: string) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  feld('strasse').dispatchEvent(e);
  return e;
};
async function tippe(text: string) {
  feld('strasse').value = text;
  feld('strasse').dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }));
  await vi.advanceTimersByTimeAsync(300);
}
/** So meldet ein Browser automatisch ausgefüllte Felder: Wert gesetzt, input und change ohne Tippart. */
function fuelleAus(werte: Record<string, string>) {
  for (const [id, wert] of Object.entries(werte)) {
    feld(id).value = wert;
    for (const art of ['input', 'change']) feld(id).dispatchEvent(new Event(art, { bubbles: true }));
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `<form><div class="feld"><div class="kombi">
    <input id="strasse" role="combobox" aria-expanded="false">
    <div class="kombi-auswahl" hidden><ul role="listbox" id="strasse-liste"></ul></div><p role="status"></p>
  </div></div><input id="plz"><input id="ort"></form>`;
  form = document.querySelector('form')!;
  abruf = vi.fn(async () => new Response(JSON.stringify({ vorschlaege: ADRESSEN })));
  vi.stubGlobal('fetch', abruf);
  adressfeld(form);
  feld('strasse').focus();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Adresse tippen', () => {
  it('sucht erst ab drei Zeichen und nur einmal nach der Tipp-Pause', async () => {
    await tippe('Mu');
    expect(abruf).not.toHaveBeenCalled();
    feld('strasse').value = 'Must';
    for (let i = 0; i < 3; i++) feld('strasse').dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }));
    await vi.advanceTimersByTimeAsync(300);
    expect(abruf).toHaveBeenCalledTimes(1);
    expect(abruf.mock.calls[0][0]).toBe('/api/adresse');
    expect(offen()).toBe(true);
    expect(document.querySelector('[role="status"]')!.textContent).toContain('2 Vorschläge');
  });

  it('Pfeil und Enter übernehmen die Adresse', async () => {
    await tippe('Musterstr');
    taste('ArrowDown');
    expect(feld('strasse').getAttribute('aria-activedescendant')).toBe(eintraege()[0].id);
    expect(eintraege()[0].getAttribute('aria-selected')).toBe('true');
    expect(taste('Enter').defaultPrevented).toBe(true);
    expect([feld('strasse').value, feld('plz').value, feld('ort').value]).toEqual(['Musterstraße 5', '97070', 'Würzburg']);
    expect(document.querySelector('[role="status"]')!.textContent).toBe('Übernommen: Musterstraße 5, 97070 Würzburg.');
    expect(offen()).toBe(false);
  });

  it('Treffer ohne Nummer: fragt nach der Hausnummer und sucht beim Ergänzen nicht neu', async () => {
    await tippe('Musterstr');
    eintraege()[1].click();
    expect(feld('strasse').value).toBe('Musterstraße ');
    expect(document.querySelector('[role="status"]')!.textContent).toBe('Bitte noch die Hausnummer ergänzen.');
    expect(document.querySelector<HTMLElement>('.kombi-hinweis')!.hidden).toBe(false);
    await tippe('Musterstraße 7');
    expect(document.querySelector<HTMLElement>('.kombi-hinweis')!.hidden).toBe(true);
    expect(abruf).toHaveBeenCalledTimes(1);
  });

  it('hakt gleichnamige Straßen in verschiedenen Orten nicht als gewählt ab', async () => {
    await tippe('Musterstraße 5');
    expect(eintraege()[0].textContent).toContain('Musterstraße 5');
    expect(eintraege().some((li) => 'gewaehlt' in li.dataset)).toBe(false);
  });

  it('Treffer ohne Nummer behält die getippte', async () => {
    await tippe('Musterstr 7b');
    eintraege()[1].click();
    expect(feld('strasse').value).toBe('Musterstraße 7b');
  });

  it('Escape schließt, Enter ohne Auswahl bleibt frei für „Weiter“', async () => {
    await tippe('Musterstr');
    expect(taste('Escape').defaultPrevented).toBe(true);
    expect(offen()).toBe(false);
    await tippe('Musterstra');
    expect(taste('Enter').defaultPrevented).toBe(false);
    expect(feld('strasse').value).toBe('Musterstra');
  });

  it('verwirft überholte Antworten', async () => {
    let alt!: (r: Response) => void;
    abruf.mockImplementationOnce(() => new Promise((r) => (alt = r)));
    await tippe('Alte');
    await tippe('Musterstr');
    alt(new Response(JSON.stringify({ vorschlaege: [{ ...ADRESSEN[0], strasse: 'Alte Gasse' }] })));
    await vi.advanceTimersByTimeAsync(10);
    expect(eintraege()[0].textContent).toContain('Musterstraße');
  });

  it('Dienst weg: keine Liste, der Text bleibt', async () => {
    abruf.mockRejectedValue(new Error('weg'));
    await tippe('Musterstr 9');
    expect(offen()).toBe(false);
    expect(feld('strasse').value).toBe('Musterstr 9');
  });
});

describe('automatisches Ausfüllen', () => {
  const PROFIL = { strasse: 'Beispielweg 3', plz: '12345', ort: 'Musterstadt' };

  it('öffnet keine Liste, sucht nichts und lässt PLZ und Ort in Ruhe', async () => {
    fuelleAus(PROFIL);
    await vi.advanceTimersByTimeAsync(1000);
    expect(abruf).not.toHaveBeenCalled();
    expect(offen()).toBe(false);
    for (const [id, wert] of Object.entries(PROFIL)) expect(feld(id).value).toBe(wert);
  });

  it('bricht eine wartende oder laufende Suche ab', async () => {
    feld('strasse').value = 'Bei';
    feld('strasse').dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }));
    fuelleAus(PROFIL);
    await vi.advanceTimersByTimeAsync(1000);
    expect(abruf).not.toHaveBeenCalled();
    expect(offen()).toBe(false);
  });

  it('auch wenn der Browser es als Texteingabe meldet, solange er mehrere Felder füllt', async () => {
    feld('strasse').value = PROFIL.strasse;
    feld('strasse').dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }));
    fuelleAus({ plz: PROFIL.plz, ort: PROFIL.ort });
    await vi.advanceTimersByTimeAsync(1000);
    expect(abruf).not.toHaveBeenCalled();
  });
});
