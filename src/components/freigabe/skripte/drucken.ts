/**
 * Gedruckt wird immer das PDF, nie die Seite. Wo der Browser aus einem Rahmen nicht drucken kann
 * (Handys), öffnet sich das PDF im neuen Tab.
 */
export function starteDrucken() {
  const knopf = document.querySelector<HTMLButtonElement>('#drucken');
  const pdf = knopf?.dataset.pdf;
  if (!knopf || !pdf) return;

  const imTab = () => void window.open(pdf, '_blank', 'noopener');
  const drucke = (rahmen: HTMLIFrameElement) => {
    try {
      rahmen.contentWindow!.focus();
      rahmen.contentWindow!.print();
    } catch {
      imTab();
    }
  };
  let rahmen = document.querySelector<HTMLIFrameElement>('#pdf-rahmen');

  knopf.addEventListener('click', () => {
    if (window.matchMedia('(pointer: coarse)').matches) return imTab();
    if (rahmen) return drucke(rahmen);
    const neu = document.createElement('iframe');
    neu.className = 'druck-rahmen';
    neu.setAttribute('aria-hidden', 'true');
    neu.tabIndex = -1;
    neu.addEventListener('load', () => {
      rahmen = neu;
      // Der PDF-Betrachter ist erst kurz nach `load` bereit.
      window.setTimeout(() => drucke(neu), 250);
    });
    neu.src = pdf;
    document.body.append(neu);
  });
}
