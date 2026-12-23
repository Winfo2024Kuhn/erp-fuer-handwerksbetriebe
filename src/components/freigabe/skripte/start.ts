/** Einstieg im Browser. In allen Zuständen außer „offen“ fehlt das Formular, dann passiert nichts. */
import { starteAuswahl } from './auswahl';
import { starteCodeFenster } from './code-fenster';
import { starteDrucken } from './drucken';
import { starteFormular } from './formular';

starteDrucken();

const form = document.querySelector<HTMLFormElement>('#freigabe-formular');
if (form) {
  const auswahl = starteAuswahl();
  const formular = starteFormular(form, auswahl);
  const fenster = starteCodeFenster({
    form,
    auswahl,
    beiFehler: formular.zeigeFehler,
    beiErfolg: () => {
      document.querySelector('#freigabe')?.remove();
      const erfolg = document.querySelector<HTMLElement>('#erfolg');
      if (erfolg) erfolg.hidden = false;
      window.scrollTo(0, 0);
      document.querySelector<HTMLElement>('#erfolg-titel')?.focus();
      document.title = 'Auftrag erteilt';
    },
  });
  formular.beiVollstaendig(fenster.oeffnen);
}
