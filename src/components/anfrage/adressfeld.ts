/** Straße mit Vorschlägen: Eine Auswahl füllt Straße, Postleitzahl und Ort. Alles bleibt von Hand änderbar. */
import { ADRESSE_ZIEL } from '../../betrieb';
import { SUCHE_MAX, SUCHE_MIN, strassenzeile, type Adresse } from '../../lib/adresse';
import { kombi, type Vorschlag } from './kombi';

interface AdressVorschlag extends Vorschlag {
  adresse: Adresse;
}

export function adressfeld(form: HTMLFormElement) {
  const [strasse, plz, ort] = ['strasse', 'plz', 'ort'].map((name) => form.querySelector<HTMLInputElement>(`#${name}`)!);
  /** Zuletzt gewählte Straße. Wer daran nur die Hausnummer ändert, braucht keine neue Suche. */
  let gewaehlt = '';

  const feld = kombi<AdressVorschlag>(strasse, {
    minZeichen: SUCHE_MIN,
    wartenMs: 250,
    async suche(text, signal) {
      if (gewaehlt && text.startsWith(gewaehlt)) return [];
      gewaehlt = '';
      try {
        const body = new FormData();
        body.set('suche', text.slice(0, SUCHE_MAX));
        const antwort = await fetch(ADRESSE_ZIEL, { method: 'POST', body, signal });
        const { vorschlaege } = (await antwort.json()) as { vorschlaege: Adresse[] };
        return vorschlaege.map((adresse) => ({
          adresse,
          text: `${adresse.strasse} ${adresse.hausnummer}`.trim(),
          zusatz: `${adresse.plz} ${adresse.ort}`.trim(),
        }));
      } catch {
        // Dienst weg oder überholt: Dann tippt man die Adresse einfach selbst.
        return [];
      }
    },
    waehle({ adresse }, getippt) {
      gewaehlt = adresse.strasse;
      const { text, hatNummer } = strassenzeile(adresse, getippt);
      for (const [el, wert] of [[plz, adresse.plz], [ort, adresse.ort]] as const) {
        el.value = wert;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
      hinweis.hidden = hatNummer;
      return hatNummer
        ? { wert: text, meldung: `Übernommen: ${text}, ${adresse.plz} ${adresse.ort}.` }
        : // Mit Leerzeichen, damit die Hausnummer gleich weitergetippt werden kann.
          { wert: `${text} `, meldung: hinweis.textContent! };
    },
  });

  const hinweis = document.createElement('p');
  hinweis.className = 'hilfe kombi-hinweis';
  hinweis.textContent = 'Bitte noch die Hausnummer ergänzen.';
  hinweis.hidden = true;
  strasse.closest('.kombi')!.after(hinweis);
  strasse.addEventListener('input', (e) => {
    if ((e as InputEvent).inputType) hinweis.hidden = true;
  });

  // Füllt der Browser mehrere Felder auf einmal, hat das Vorrang vor einer laufenden Suche.
  for (const el of [plz, ort]) {
    el.addEventListener('input', () => {
      if (document.activeElement !== el) feld.schliesse();
    });
  }
}
