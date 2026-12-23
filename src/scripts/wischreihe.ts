// Bedienung der Wischreihe: Der Block auf der Schiene läuft mit dem Finger mit, Knöpfe fahren ein Feld weiter.
// Gewischt wird mit dem normalen Scrollen des Browsers, hier wird nichts abgefangen.
import { aktivesFeld, blockLage, naechsteLage } from './wischreihe-lage';

export function starteWischreihe(wurzel: HTMLElement) {
  const bahn = wurzel.querySelector<HTMLElement>('[data-bahn]')!;
  const steuer = wurzel.querySelector<HTMLElement>('[data-steuer]');
  const block = wurzel.querySelector<HTMLElement>('[data-block]');
  const pfeile = [...wurzel.querySelectorAll<HTMLButtonElement>('[data-richtung]')];
  const wahl = [...wurzel.querySelectorAll<HTMLButtonElement>('[data-wahl]')];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');

  let lagen: number[] = [];
  let anschlag = 0;
  let bild = 0;

  const fahre = (left: number) => bahn.scrollTo({ left, behavior: ruhig.matches ? 'auto' : 'smooth' });

  function messen() {
    const felder = [...(bahn.firstElementChild?.children ?? [])].map((f) => f.getBoundingClientRect().left);
    lagen = felder.map((x) => x - felder[0]);
    anschlag = Math.max(0, bahn.scrollWidth - bahn.clientWidth);
    const wischbar = anschlag > 1;
    // Nur eine Bahn, die sich bewegt, gehört in die Tab-Reihenfolge
    if (wischbar) bahn.tabIndex = 0;
    else bahn.removeAttribute('tabindex');
    if (steuer) steuer.hidden = !wischbar;
    if (block) block.style.width = `${blockLage(0, bahn.clientWidth, bahn.scrollWidth).breite}%`;
    zeigen();
  }

  function zeigen() {
    bild = 0;
    const stand = bahn.scrollLeft;
    if (block) block.style.transform = `translateX(${blockLage(stand, bahn.clientWidth, bahn.scrollWidth).versatz}%)`;
    for (const p of pfeile) p.setAttribute('aria-disabled', String(p.dataset.richtung === '1' ? stand >= anschlag - 1 : stand <= 1));
    const vorn = aktivesFeld(stand, lagen, anschlag);
    wahl.forEach((k, i) => (i === vorn ? k.setAttribute('aria-current', 'true') : k.removeAttribute('aria-current')));
  }

  bahn.addEventListener('scroll', () => (bild ||= requestAnimationFrame(zeigen)), { passive: true });
  for (const p of pfeile) {
    p.addEventListener('click', () => fahre(naechsteLage(bahn.scrollLeft, lagen, anschlag, p.dataset.richtung === '1' ? 1 : -1)));
  }
  wahl.forEach((k, i) => k.addEventListener('click', () => fahre(Math.min(lagen[i], anschlag))));
  new ResizeObserver(messen).observe(wurzel.parentElement!);
  document.fonts?.ready.then(messen);
  messen();
}
