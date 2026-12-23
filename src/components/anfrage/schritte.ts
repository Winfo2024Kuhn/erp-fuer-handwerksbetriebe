/**
 * Wechsel zwischen den Schritten. Jeder Schritt ist ein Eintrag im Browser-Verlauf, so führen die
 * Zurück- und Vor-Taste des Browsers durchs Formular. Im Verlauf steht nur die Nummer des Schritts.
 */
import { SCHRITTE } from '../../lib/anfrage-schritte';

const LETZTER = SCHRITTE.length - 1;
/** So lange nach einem Wechsel zählt kein weiteres „Weiter“, sonst überspringt ein Doppelklick einen Schritt. */
const DOPPELKLICK_MS = 350;

const imVerlauf = (): number | null => {
  const nr: unknown = history.state?.anfrageSchritt;
  return typeof nr === 'number' && nr >= 0 && nr <= LETZTER ? nr : null;
};
const merke = (nr: number, neu = false) => history[neu ? 'pushState' : 'replaceState']({ ...history.state, anfrageSchritt: nr }, '');

export function starteSchritte(form: HTMLFormElement, optionen: { ersterOffener: () => number; beiWechsel: (amEnde: boolean) => void }) {
  const abschnitte = [...form.querySelectorAll<HTMLElement>('.schritt')];
  const zurueck = form.querySelector<HTMLButtonElement>('#anfrage-zurueck')!;
  const weiter = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const text = form.querySelector<HTMLElement>('[data-fortschritt]')!;
  const balken = form.querySelector<HTMLElement>('[data-balken]')!;

  let aktuell = 0;
  let fertig = false;
  let gewechselt = -DOPPELKLICK_MS;
  /** Ein Klick mit Maus oder Finger bekommt die Bewegung zur Seite, die Tastatur nur das Überblenden. */
  let perZeiger = false;
  let ziel: { nr: number; danach?: () => void } | null = null;

  function zeige(nr: number, danach?: () => void) {
    const richtung = Math.sign(nr - aktuell);
    aktuell = nr;
    gewechselt = performance.now();
    abschnitte.forEach((el, i) => {
      el.classList.toggle('ist-aktiv', i === nr);
      el.inert = i !== nr;
    });
    text.textContent = `Schritt ${nr + 1} von ${SCHRITTE.length}`;
    balken.style.transform = `scaleX(${(nr + 1) / SCHRITTE.length})`;
    zurueck.hidden = nr === 0;
    weiter.textContent = nr === LETZTER ? 'Anfrage senden' : 'Weiter';
    optionen.beiWechsel(nr === LETZTER);

    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const weg = perZeiger && !ruhig ? richtung * 24 : 0;
    perZeiger = false;
    if (richtung !== 0) {
      abschnitte[nr].animate?.([{ opacity: 0, transform: `translateX(${weg}px)` }, { opacity: 1, transform: 'none' }], {
        duration: 220,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
      });
    }

    // Steht der Anfang des Kastens nicht im Bild (Handy), dorthin springen.
    const oben = form.getBoundingClientRect().top;
    if (oben < 64 || oben > window.innerHeight / 2) form.scrollIntoView({ block: 'start' });
    if (danach) danach();
    else abschnitte[nr].querySelector<HTMLElement>('h2')!.focus({ preventScroll: true });
  }

  /** Geht zu einem früheren Schritt, über den Verlauf, damit „Vor“ und „Zurück“ weiter stimmen. */
  function zurueckZu(nr: number, danach?: () => void) {
    if (nr === aktuell) return danach?.();
    ziel = { nr, danach };
    history.go(nr - aktuell);
  }

  window.addEventListener('popstate', () => {
    if (fertig) return;
    const nr = imVerlauf();
    // Eine Sprungmarke (z. B. „Zum Inhalt“) legt einen leeren Eintrag an. Er gehört zum selben Schritt.
    if (nr === null) return merke(aktuell);
    if (ziel && nr > ziel.nr) return history.go(ziel.nr - nr);
    const danach = ziel?.danach;
    ziel = null;
    zeige(nr, danach);
  });

  form.addEventListener('click', (e) => {
    if ((e.target as Element).closest('.schritt-knoepfe button')) perZeiger = e.detail > 0;
  });
  zurueck.addEventListener('click', () => zurueckZu(aktuell - 1));

  history.scrollRestoration = 'manual';
  if (imVerlauf() === null) merke(0);
  // Nach dem Neuladen steht der Browser noch beim alten Schritt. Er gilt nur, wenn die Angaben davor noch da sind.
  window.addEventListener('pageshow', (e) => {
    const nr = imVerlauf() ?? 0;
    if (e.persisted || nr === aktuell) return;
    const offen = Math.min(nr, optionen.ersterOffener());
    zeige(nr);
    if (offen < nr) zurueckZu(offen);
  });

  return {
    aktuell: () => aktuell,
    amEnde: () => aktuell === LETZTER,
    zuFrueh: () => performance.now() - gewechselt < DOPPELKLICK_MS,
    zurueckZu,
    weiter() {
      merke(aktuell + 1, true);
      zeige(aktuell + 1);
    },
    /** Nach dem Absenden führt „Zurück“ nicht mehr durch die leeren Schritte. */
    beende() {
      fertig = true;
      if (aktuell > 0) history.go(-aktuell);
    },
  };
}
