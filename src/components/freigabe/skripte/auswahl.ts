/** Varianten und zusätzliche Leistungen: Auswahl lesen, Beträge mitrechnen. Verbindlich rechnet das ERP. */
import type { RechenDaten } from '../../../lib/freigabe-ansicht';
import { berechneBrutto, berechneNetto, formatiereEuro, offeneAlternativGruppen } from '../../../lib/freigabe-positionen';

export interface Auswahl {
  blockIds(): Set<string>;
  /** Je noch offener Gruppe deren erste Variante. */
  offeneVarianten(): HTMLInputElement[];
  beiAenderung(rueckruf: () => void): void;
}

const setze = (ziel: string, text: string) => {
  for (const el of document.querySelectorAll(ziel)) if (el.textContent !== text) el.textContent = text;
};

export function starteAuswahl(): Auswahl {
  const roh = document.querySelector('#freigabe-daten')?.textContent;
  const daten: RechenDaten = roh ? JSON.parse(roh) : { positionen: [], basisNetto: null, mwstProzent: null };
  const felder = [...document.querySelectorAll<HTMLInputElement>('.option-feld')];
  const rueckrufe: (() => void)[] = [];

  const blockIds = () => new Set(felder.filter((f) => f.checked).map((f) => f.dataset.blockId ?? ''));
  const offeneVarianten = () =>
    offeneAlternativGruppen(daten.positionen, blockIds())
      .map((gruppe) => felder.find((f) => f.dataset.blockId === gruppe.positionen[0]?.blockId))
      .filter((f): f is HTMLInputElement => f !== undefined);

  const rechne = () => {
    const netto = berechneNetto(daten.basisNetto, daten.positionen, blockIds());
    const brutto = berechneBrutto(netto, daten.mwstProzent);
    const zusatz = netto - (daten.basisNetto ?? 0);
    setze('#summe-auswahl', formatiereEuro(zusatz, { mitVorzeichen: true }));
    setze('#summe-netto', formatiereEuro(netto));
    setze('#summe-steuer', formatiereEuro(brutto - netto));
    setze('[data-betrag]', formatiereEuro(brutto));
    const zeile = document.querySelector<HTMLElement>('#zeile-auswahl');
    if (zeile) zeile.hidden = zusatz === 0;
    const offen = document.querySelector<HTMLElement>('[data-noch-offen]');
    if (offen) offen.hidden = offeneVarianten().length === 0;
  };

  for (const feld of felder) {
    feld.addEventListener('change', () => {
      const fehler = feld.closest('fieldset')?.querySelector<HTMLElement>('[data-wahl-fehler]');
      if (fehler) fehler.hidden = true;
      rechne();
      rueckrufe.forEach((r) => r());
    });
  }
  // Beim Zurückblättern stellt der Browser Häkchen wieder her, ohne ein Ereignis zu melden.
  if (felder.length > 0) rechne();

  return { blockIds, offeneVarianten, beiAenderung: (r) => void rueckrufe.push(r) };
}
