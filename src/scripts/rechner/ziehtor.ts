// Das eine Bedienbare der Seite: Tor breiter ziehen, Kalkulation rechnet mit.
import { BREITE, alsEuro, alsMeter, alsStunden, kalkuliere, rasteEin } from './kalkulation';
import { breiteAusAnteil, griffAnteil, schriftBreite, torRechtecke } from './torflaeche';

const SVG = 'http://www.w3.org/2000/svg';

export function starteZiehtor(wurzel: HTMLElement) {
  const finde = <T extends Element>(s: string) => wurzel.querySelector<T>(s)!;
  const feld = finde<HTMLElement>('[data-feld]');
  const gruppe = finde<SVGGElement>('[data-rechtecke]');
  const griff = finde<HTMLElement>('[data-griff]');
  const regler = finde<HTMLInputElement>('input[type="range"]');
  const wort = finde<HTMLElement>('[data-wort]');
  const ausgabe = (name: string) => finde<HTMLElement>(`[data-wert="${name}"]`);

  let breite: number = BREITE.start;
  let letzte = -1;
  let laeuft = 0;

  /** Das Tor folgt stufenlos, gerechnet wird auf 10 cm */
  function zeige(neu: number) {
    breite = neu;
    const rechtecke = torRechtecke(breite);
    while (gruppe.children.length < rechtecke.length) gruppe.append(document.createElementNS(SVG, 'rect'));
    while (gruppe.children.length > rechtecke.length) gruppe.lastElementChild!.remove();
    rechtecke.forEach((r, i) => {
      const el = gruppe.children[i];
      el.setAttribute('class', r.k);
      el.setAttribute('x', r.x.toFixed(2));
      el.setAttribute('y', r.y.toFixed(2));
      el.setAttribute('width', r.b.toFixed(2));
      el.setAttribute('height', r.h.toFixed(2));
    });
    griff.style.transform = `translate(${griffAnteil(breite) * feld.clientWidth}px, 0)`;
    wort.style.fontStretch = `${schriftBreite(rasteEin(breite)).toFixed(1)}%`;

    const k = kalkuliere(breite);
    if (k.breite === letzte) return;
    letzte = k.breite;
    regler.value = String(k.breite);
    regler.setAttribute('aria-valuetext', `${alsMeter(k.breite)}, Arbeit und Material ${alsEuro(k.summe)}`);
    for (const g of k.gaenge) ausgabe(g.name).textContent = alsStunden(g.stunden);
    ausgabe('breite').textContent = alsMeter(k.breite);
    ausgabe('stunden').textContent = alsStunden(k.stunden);
    ausgabe('arbeitskosten').textContent = alsEuro(k.arbeitskosten);
    ausgabe('material').textContent = alsEuro(k.material);
    ausgabe('summe').textContent = alsEuro(k.summe);
  }

  function fahre(von: number, nach: number, dauer: number) {
    cancelAnimationFrame(laeuft);
    const start = performance.now();
    const bild = (t: number) => {
      const f = Math.min(1, (t - start) / dauer);
      zeige(von + (nach - von) * (1 - (1 - f) ** 4));
      if (f < 1) laeuft = requestAnimationFrame(bild);
    };
    laeuft = requestAnimationFrame(bild);
  }

  // Ziehen: Griff bleibt unter dem Finger, hinter dem Anschlag wird es zäh
  let versatz = 0;
  const zieh = (e: PointerEvent) => {
    const kante = feld.getBoundingClientRect();
    const roh = breiteAusAnteil((e.clientX - versatz - kante.left) / kante.width);
    const drueber = roh - Math.min(BREITE.max, Math.max(BREITE.min, roh));
    zeige(roh - drueber + Math.sign(drueber) * Math.min(0.12, Math.abs(drueber) * 0.12));
  };
  griff.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    cancelAnimationFrame(laeuft);
    griff.setPointerCapture(e.pointerId);
    griff.classList.add('gefasst');
    const kante = feld.getBoundingClientRect();
    versatz = e.clientX - (kante.left + griffAnteil(breite) * kante.width);
  });
  griff.addEventListener('pointermove', (e) => griff.hasPointerCapture(e.pointerId) && zieh(e));
  griff.addEventListener('lostpointercapture', () => {
    griff.classList.remove('gefasst');
    fahre(breite, rasteEin(breite), 180);
  });
  // Tastatur und Regler: sofort, ohne Fahrt
  regler.addEventListener('input', () => {
    cancelAnimationFrame(laeuft);
    zeige(Number(regler.value));
  });
  new ResizeObserver(() => zeige(breite)).observe(feld);

  // Einmal vormachen, was hier geht
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vormachen = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        vormachen.disconnect();
        if (breite === BREITE.start) fahre(2.9, BREITE.start, 1400);
      },
      { threshold: 0.6 },
    );
    vormachen.observe(feld);
  }
}
