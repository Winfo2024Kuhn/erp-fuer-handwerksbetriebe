/** Formular der Freigabe: Pflichtangaben am Feld prüfen, Leiste am unteren Rand steuern. */
import { offenePunkte, type OffenerPunkt, leistenText } from '../../../lib/freigabe-form';
import type { Auswahl } from './auswahl';

const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function starteFormular(form: HTMLFormElement, auswahl: Auswahl) {
  const weiter = form.querySelector<HTMLButtonElement>('#weiter')!;
  const fehlerText = form.querySelector<HTMLElement>('#formular-fehler')!;
  const leiste = document.querySelector<HTMLElement>('#bodenleiste');
  const leistenKnopf = document.querySelector<HTMLButtonElement>('#bodenleiste-knopf');
  let fortfahren: (() => Promise<void>) | undefined;

  const punkte = () => offenePunkte(form, auswahl.offeneVarianten());

  const fehlerFeld = (feld: HTMLInputElement) =>
    feld.type === 'radio'
      ? feld.closest('fieldset')?.querySelector<HTMLElement>('[data-wahl-fehler]')
      : form.querySelector<HTMLElement>(`#${feld.name}-fehler`);

  const markiere = ({ feld, meldung }: OffenerPunkt) => {
    const ziel = fehlerFeld(feld);
    if (ziel) {
      ziel.textContent = meldung;
      ziel.hidden = false;
    }
    feld.setAttribute('aria-invalid', 'true');
  };
  const entmarkiere = (feld: HTMLInputElement) => {
    const ziel = fehlerFeld(feld);
    if (ziel) ziel.hidden = true;
    feld.removeAttribute('aria-invalid');
  };

  const springeZu = ({ feld }: OffenerPunkt) => {
    (feld.closest('fieldset, .haken, .feld') ?? feld).scrollIntoView({ behavior: ruhig() ? 'auto' : 'smooth', block: 'center' });
    feld.focus({ preventScroll: true });
  };

  const zeigeFehler = (meldung: string) => {
    fehlerText.textContent = meldung;
    fehlerText.hidden = false;
    fehlerText.scrollIntoView({ behavior: ruhig() ? 'auto' : 'smooth', block: 'center' });
  };

  const aktualisiereLeiste = () => {
    if (leistenKnopf) leistenKnopf.textContent = leistenText(punkte().length === 0);
  };

  form.addEventListener('input', (e) => {
    const feld = e.target as HTMLInputElement;
    if (feld.getAttribute('aria-invalid') && !punkte().some((p) => p.feld === feld)) entmarkiere(feld);
    aktualisiereLeiste();
  });
  auswahl.beiAenderung(() => {
    document.querySelectorAll('.option-feld[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
    aktualisiereLeiste();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (weiter.getAttribute('aria-disabled') === 'true') return;
    fehlerText.hidden = true;
    const offen = punkte();
    if (offen.length > 0) {
      offen.forEach(markiere);
      springeZu(offen[0]);
      return;
    }
    const beschriftung = weiter.textContent;
    weiter.setAttribute('aria-disabled', 'true');
    weiter.textContent = 'Code wird verschickt …';
    await fortfahren?.();
    weiter.removeAttribute('aria-disabled');
    weiter.textContent = beschriftung;
  });

  // Erst zum ersten offenen Punkt führen, ohne gleich Fehler anzuzeigen.
  leistenKnopf?.addEventListener('click', () => {
    const [erster] = punkte();
    if (erster) springeZu(erster);
    else form.requestSubmit();
  });
  if (leiste) {
    new IntersectionObserver(([eintrag]) => {
      const zeigen = !eintrag.isIntersecting && eintrag.boundingClientRect.top > 0;
      leiste.classList.toggle('ist-da', zeigen);
      leiste.inert = !zeigen;
    }).observe(weiter);
  }
  aktualisiereLeiste();

  return { zeigeFehler, beiVollstaendig: (r: () => Promise<void>) => void (fortfahren = r) };
}
