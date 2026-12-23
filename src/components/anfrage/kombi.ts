/**
 * Combobox nach dem WAI-ARIA-Muster: Eingabefeld mit eigener Vorschlagsliste. Der Fokus bleibt im
 * Feld, eigener Text ist immer erlaubt. Markup: Feld.astro.
 *
 * Automatisches Ausfüllen durch den Browser ist kein Tippen: Es öffnet keine Liste und sucht nichts.
 */
import { trefferTeile } from '../../lib/suchtext';

export interface Vorschlag {
  text: string;
  /** Zweite, leisere Angabe, z. B. der Ort. */
  zusatz?: string;
}

interface Optionen<T extends Vorschlag> {
  suche: (text: string, signal: AbortSignal) => T[] | Promise<T[]>;
  /** Text für das Feld und Ansage für Vorleseprogramme. Ohne Angabe der Text des Vorschlags. */
  waehle?: (vorschlag: T, getippt: string) => { wert: string; meldung?: string };
  minZeichen?: number;
  wartenMs?: number;
}

const istAutofill = (feld: HTMLElement): boolean => {
  try {
    return feld.matches(':autofill');
  } catch {
    return false;
  }
};

/** Tippen, Löschen, Einfügen und Diktat nennen ihre Art, automatisches Ausfüllen tut das nicht. */
const istGetippt = (e: Event): boolean => {
  const art = (e as InputEvent).inputType;
  return Boolean(art) && art !== 'insertReplacementText' && !istAutofill(e.target as HTMLElement);
};

export function kombi<T extends Vorschlag>(feld: HTMLInputElement, o: Optionen<T>) {
  const { suche, waehle = (v: T): { wert: string; meldung?: string } => ({ wert: v.text }), minZeichen = 1, wartenMs = 0 } = o;
  const huelle = feld.closest<HTMLElement>('.kombi')!;
  const auswahl = huelle.querySelector<HTMLElement>('.kombi-auswahl')!;
  const liste = huelle.querySelector<HTMLUListElement>('[role="listbox"]')!;
  const knopf = huelle.querySelector<HTMLButtonElement>('.kombi-knopf');
  const status = huelle.querySelector<HTMLElement>('[role="status"]')!;

  let vorschlaege: T[] = [];
  let aktiv = -1;
  let warten: ReturnType<typeof setTimeout> | undefined;
  let laufend: AbortController | undefined;

  const offen = () => !auswahl.hidden;
  const setzeOffen = (wert: boolean) => {
    auswahl.hidden = !wert;
    for (const el of [feld, knopf]) el?.setAttribute('aria-expanded', String(wert));
  };

  /** Hält die Liste über der Bildschirmtastatur: erst Platz schaffen, dann die Höhe begrenzen. */
  function passeHoeheAn(platzSchaffen = false) {
    if (!offen()) return;
    const sicht = window.visualViewport;
    const unten = sicht ? sicht.offsetTop + sicht.height : window.innerHeight;
    const frei = () => unten - feld.getBoundingClientRect().bottom - 16;
    if (platzSchaffen && frei() < 300) feld.closest('.feld')!.scrollIntoView({ block: 'start' });
    auswahl.style.maxHeight = `${Math.round(Math.min(360, Math.max(140, frei())))}px`;
  }

  function schliesse() {
    clearTimeout(warten);
    laufend?.abort();
    laufend = undefined;
    aktiv = -1;
    feld.removeAttribute('aria-activedescendant');
    setzeOffen(false);
    status.textContent = '';
  }

  function markiere(nr: number) {
    aktiv = nr;
    [...liste.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === nr)));
    const el = liste.children[nr];
    if (!el) return feld.removeAttribute('aria-activedescendant');
    feld.setAttribute('aria-activedescendant', el.id);
    el.scrollIntoView?.({ block: 'nearest' });
  }

  function zeichne(eingabe: string) {
    liste.replaceChildren(
      ...vorschlaege.map((v, i) => {
        const li = document.createElement('li');
        li.id = `${liste.id}-${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', 'false');
        // Mit Zusatz ist der Text nicht eindeutig: Dieselbe Straße gibt es in vielen Orten.
        if (!v.zusatz && v.text === feld.value) li.dataset.gewaehlt = '';
        const text = document.createElement('span');
        const [davor, treffer, danach] = trefferTeile(v.text, eingabe);
        const fett = document.createElement('b');
        fett.textContent = treffer;
        text.append(davor, ...(treffer ? [fett] : []), danach);
        li.append(text);
        if (v.zusatz) {
          const zusatz = document.createElement('small');
          zusatz.textContent = v.zusatz;
          li.append(' ', zusatz);
        }
        return li;
      }),
    );
  }

  /** Sucht und zeigt die Treffer. Kommt inzwischen etwas Neueres, zählt nur das. */
  async function zeige(eingabe: string, perTaste = false) {
    laufend?.abort();
    const lauf = (laufend = new AbortController());
    const gefunden = await suche(eingabe, lauf.signal);
    if (lauf.signal.aborted) return;
    vorschlaege = gefunden;
    if (vorschlaege.length === 0) {
      schliesse();
      status.textContent = 'Keine Vorschläge, Ihr Text gilt.';
      return;
    }
    zeichne(eingabe);
    markiere(-1);
    const warZu = !offen();
    auswahl.toggleAttribute('data-ohne-weg', perTaste);
    setzeOffen(true);
    if (warZu) passeHoeheAn(true);
    status.textContent = `${vorschlaege.length === 1 ? '1 Vorschlag' : `${vorschlaege.length} Vorschläge`}, Auswahl mit den Pfeiltasten.`;
  }

  function uebernehme(nr: number) {
    const v = vorschlaege[nr];
    if (!v) return;
    const getippt = feld.value;
    schliesse();
    const { wert, meldung = '' } = waehle(v, getippt);
    feld.value = wert;
    // Kein getipptes Ereignis: räumt nur den Fehlertext weg.
    feld.dispatchEvent(new Event('input', { bubbles: true }));
    // Erst danach, das Ereignis leert die Ansage.
    status.textContent = meldung;
  }

  feld.addEventListener('input', (e) => {
    if (!istGetippt(e)) return schliesse();
    clearTimeout(warten);
    laufend?.abort();
    markiere(-1);
    const eingabe = feld.value.trim();
    if (eingabe.length < minZeichen) return schliesse();
    warten = setTimeout(() => void zeige(eingabe), wartenMs);
  });

  feld.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const anzahl = vorschlaege.length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const runter = e.key === 'ArrowDown';
      if (offen()) markiere(runter ? (aktiv + 1) % anzahl : (aktiv <= 0 ? anzahl : aktiv) - 1);
      else if (feld.value.trim().length >= minZeichen || knopf) {
        void zeige(feld.value.trim(), true).then(() => offen() && markiere(runter ? 0 : vorschlaege.length - 1));
      }
    } else if (e.key === 'Enter') {
      if (offen() && aktiv >= 0) {
        e.preventDefault();
        uebernehme(aktiv);
      } else schliesse();
    } else if (e.key === 'Escape' && offen()) {
      e.preventDefault();
      schliesse();
    }
  });

  // Der Fokus bleibt beim Klicken im Feld, sonst ginge die Liste vor dem Klick zu.
  for (const el of [liste, knopf]) el?.addEventListener('mousedown', (e) => e.preventDefault());
  liste.addEventListener('click', (e) => {
    const li = (e.target as Element).closest('li');
    if (li) uebernehme([...liste.children].indexOf(li));
  });
  knopf?.addEventListener('click', (e) => {
    if (offen()) return schliesse();
    // Am Handy ohne Fokus, damit die Bildschirmtastatur der Liste nicht den Platz nimmt.
    if ((e as PointerEvent).pointerType !== 'touch') feld.focus({ preventScroll: true });
    void zeige('');
  });
  document.addEventListener('pointerdown', (e) => {
    if (offen() && !huelle.contains(e.target as Node)) schliesse();
  });
  huelle.addEventListener('focusout', (e) => {
    const ziel = (e as FocusEvent).relatedTarget as Node | null;
    if (!ziel || !huelle.contains(ziel)) schliesse();
  });
  window.visualViewport?.addEventListener('resize', () => passeHoeheAn(true));

  return { schliesse };
}
