// Steuert den ersten Abschnitt: Scrollen öffnet das Tor, der Laptop klappt auf, Handy und Laptop kommen nach vorn.
// Bis three.js geladen ist (oder wenn es kein WebGL gibt), drehen sich die gezeichneten Flügel.
import { FORMATE, PFOSTEN, gesamtBreite } from './teile';
import type { Szene } from './szene';
import type { Film } from '../video';

const klemme = (v: number, von = 0, bis = 1) => Math.min(bis, Math.max(von, v));
const phase = (p: number, von: number, bis: number) => klemme((p - von) / (bis - von));
const sanft = (t: number) => t * t * (3 - 2 * t);
const misch = (a: number, b: number, t: number) => a + (b - a) * t;

/** So viel näher kommt die Kamera mindestens. Ist die Bühne breiter als das Tor, noch näher, bis die Pfosten aus dem Bild sind. */
const NAEHE = 1.42;

/** Wann was passiert, als Anteil am Scrollweg. Der kurze Weg auf Touch-Geräten beginnt sofort und lässt keine leere Strecke. */
type Takt = Record<'offen' | 'fahrt' | 'mitte' | 'vor' | 'frei' | 'klapp' | 'dreh' | 'text' | 'zeigen' | 'torWeg', [number, number]>;
const TAKT_GROSS: Takt = {
  offen: [0.03, 0.7],
  fahrt: [0.16, 0.8],
  mitte: [0.1, 0.52],
  vor: [0.14, 0.76],
  frei: [0.14, 0.46],
  klapp: [0.12, 0.6],
  dreh: [0.26, 0.74],
  text: [0.04, 0.18],
  zeigen: [0.76, 0.88],
  torWeg: [0.55, 0.75],
};
const TAKT_TOUCH: Takt = {
  offen: [0, 0.66],
  fahrt: [0.1, 0.82],
  mitte: [0.06, 0.52],
  vor: [0.06, 0.82],
  frei: [0.08, 0.4],
  klapp: [0.04, 0.5],
  dreh: [0.14, 0.78],
  text: [0.08, 0.34],
  zeigen: [0.8, 0.92],
  torWeg: [0.5, 0.75],
};

/** Breite der Geräte hinter dem geschlossenen Tor, gemessen an der Einfahrt (Querformat) */
const QUER_BREITE = 1.5;

const TOR = FORMATE.hoch;
const SEITE = gesamtBreite(TOR) / TOR.hoehe;

export function starteHero(hero: HTMLElement, film: Film) {
  const finde = <T extends Element>(s: string) => hero.querySelector<T>(s)!;
  const buehne = finde<HTMLElement>('[data-buehne]');
  const text = finde<HTMLElement>('[data-hero-text]');
  const boden = finde<HTMLElement>('[data-hero-boden]');
  const hof = finde<HTMLElement>('[data-hero-hof]');
  const geraete = finde<HTMLElement>('[data-hero-geraete]');
  const laptop = finde<HTMLElement>('[data-hero-laptop]');
  const deckel = finde<HTMLElement>('[data-deckel]');
  const handy = finde<HTMLElement>('[data-hero-handy]');
  const unterschrift = finde<HTMLElement>('[data-hero-unterschrift]');
  const tor = finde<HTMLElement>('[data-hero-tor]');
  const torfeld = finde<HTMLElement>('[data-hero-torfeld]');
  const leinwand = finde<HTMLCanvasElement>('canvas');
  const fluegel = [...hero.querySelectorAll<HTMLElement>('.fluegel')];
  const hochkant = matchMedia('(max-aspect-ratio: 1/1)');
  const klein = matchMedia('(max-width: 1199px)');
  const maus = matchMedia('(hover: hover) and (pointer: fine)').matches;

  let masse = messen();
  let szene: Szene | null = null;
  let sichtbar = true;
  let bildId = 0;
  let zuletzt = 0;
  let p = ziel();
  // Feder für die Maus: Lage und Geschwindigkeit
  const m = { x: 0, y: 0, vx: 0, vy: 0, zx: 0, zy: 0 };

  function messen() {
    const s = buehne.getBoundingClientRect();
    const t = torfeld.getBoundingClientRect();
    // Das Tor steht unten mittig im Feld, so groß es passt (wie im CSS)
    const b = Math.min(t.width, t.height * SEITE);
    const o = { x: t.left - s.left + (t.width - b) / 2, y: t.bottom - s.top - b / SEITE, b, h: b / SEITE };
    const rand = (o.b * PFOSTEN) / gesamtBreite(TOR);
    return {
      hoch: hochkant.matches,
      breite: buehne.clientWidth,
      hoehe: buehne.clientHeight,
      tor: o,
      /** Quer steht das Tor rechts. So weit liegt seine Mitte neben der Bühnenmitte. */
      versatz: o.x + o.b / 2 - buehne.clientWidth / 2,
      licht: { x: o.x + rand, y: o.y, b: o.b - 2 * rand, h: o.h },
      // offset*: die Endlage, ohne die gerade gesetzte Verschiebung
      f: { x: geraete.offsetLeft, y: geraete.offsetTop, b: geraete.offsetWidth, h: geraete.offsetHeight },
      oben: parseFloat(getComputedStyle(buehne).top) || 0,
      ziehbar: hero.offsetHeight - buehne.offsetHeight,
    };
  }

  /** Scrollweg im Abschnitt, 0 bis 1 */
  function ziel() {
    return masse.ziehbar > 0 ? klemme((masse.oben - hero.getBoundingClientRect().top) / masse.ziehbar) : 0;
  }

  function zeichnen() {
    const { f, licht, breite, hoehe, hoch } = masse;
    const takt = klein.matches ? TAKT_TOUCH : TAKT_GROSS;
    const anteil = (name: keyof Takt) => phase(p, ...takt[name]);
    const offen = sanft(anteil('offen'));
    const fahrt = sanft(anteil('fahrt'));
    const naehe = misch(1, Math.max(NAEHE, (breite / licht.b) * 1.14), fahrt);
    const vor = sanft(anteil('vor'));
    // Beim Hineingehen rückt das Tor in die Mitte
    const seit = 1 - sanft(anteil('mitte'));
    const versatz = masse.versatz * seit;

    // Die Geräte stehen erst klein auf dem Hofboden hinter dem Tor. Quer verschwindet der Laptop links hinter dem Pfosten.
    const s0 = hoch ? (licht.h * 0.86) / f.h : (licht.b * QUER_BREITE) / f.b;
    const s = misch(s0, 1, vor);
    const unten = licht.y + licht.h - 6;
    const y = misch(unten, f.y + f.h, vor) - (f.y + f.h);
    const x = versatz - (hoch ? 0 : ((licht.b * (QUER_BREITE - 0.96)) / 2) * seit);
    geraete.style.transform = vor < 1 || seit > 0 ? `translate(${x}px, ${y}px) scale(${s})` : 'none';
    geraete.style.opacity = '1';

    // Zu sehen ist nur, was in der Toröffnung liegt, bis das Tor den Blick freigibt. Quer bleiben die Pfosten die Grenze, bis sie aus dem Bild sind.
    const zu = 1 - sanft(anteil('frei'));
    const halb = (licht.b * naehe) / 2;
    const seiten = hoch ? [breite - licht.x - licht.b, licht.x].map((n) => n * zu) : [breite / 2 - versatz - halb, breite / 2 + versatz - halb];
    const rand = [licht.y * zu, seiten[0], (hoehe - licht.y - licht.h) * zu, seiten[1]];
    hof.style.clipPath = rand.some((n) => n > 0) ? `inset(${rand.map((n) => `${Math.max(0, n)}px`).join(' ')})` : 'none';
    // Bodenlinie: erst knapp hinter dem Tor, am Ende unter den Geräten
    const linie = misch(hoehe - licht.y - licht.h + 14, hoehe * 0.17, vor);
    boden.style.transform = `translateY(${boden.offsetHeight - linie}px)`;

    const klapp = 1 - sanft(anteil('klapp'));
    deckel.style.transform = klapp > 0 ? `rotateX(${(hoch ? -58 : -26) * klapp}deg)` : 'none';
    const dreh = 1 - sanft(anteil('dreh'));
    const nah = f.b / 100;
    // Vorn angekommen stehen die Geräte still: Schon eine kleine Drehung rechnet das Bild um und macht die Schrift unscharf
    const zeigen = anteil('zeigen');
    const folgt = (1 - sanft(zeigen)) * m.x;
    const drehung = -34 * dreh + folgt * 3 * vor;
    laptop.style.transform = folgt ? `translate(${-folgt * 0.35 * nah}px, 0)` : 'none';
    handy.style.transform = folgt || drehung ? `perspective(1400px) translate(${-folgt * 0.9 * nah}px, 0) rotateY(${drehung.toFixed(3)}deg)` : 'none';

    // Quer liegt der Text dort, wo Tor und Geräte gleich hinrücken
    const weg = hoch ? anteil('text') : phase(p, 0.03, 0.17);
    text.style.opacity = String(1 - weg);
    text.style.transform = `translateY(${-56 * weg}px)`;
    text.style.visibility = weg === 1 ? 'hidden' : 'visible';
    unterschrift.style.opacity = String(zeigen);
    unterschrift.style.visibility = zeigen > 0 ? 'visible' : 'hidden';
    film.zeige(sichtbar && !document.hidden && p > 0.3);

    if (szene) szene.zeichnen({ offen, naehe, versatz, mausX: m.x, mausY: m.y });
    else {
      tor.classList.toggle('bewegt', offen > 0);
      tor.style.transform = `translateX(${versatz - masse.versatz}px) scale(${naehe})`;
      tor.style.opacity = String(1 - anteil('torWeg'));
      fluegel.forEach((el, i) => (el.style.transform = `rotateY(${(i % 2 ? 100 : -100) * offen}deg)`));
    }
  }

  function schritt(jetzt: number) {
    bildId = 0;
    const dt = Math.min(0.032, (jetzt - zuletzt) / 1000 || 0.016);
    zuletzt = jetzt;
    const z = ziel();
    p += (z - p) * (1 - Math.exp(-dt * 11));
    if (Math.abs(z - p) < 0.0004) p = z;
    m.vx += ((m.zx - m.x) * 70 - m.vx * 13) * dt;
    m.vy += ((m.zy - m.y) * 70 - m.vy * 13) * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const ruhig = Math.abs(m.zx - m.x) + Math.abs(m.zy - m.y) + Math.abs(m.vx) + Math.abs(m.vy) < 0.002;
    zeichnen();
    if (p !== z || !ruhig) weiter();
  }

  // Gezeichnet wird nur, wenn sich etwas ändert und der Abschnitt zu sehen ist
  function weiter() {
    if (!bildId && sichtbar && !document.hidden) bildId = requestAnimationFrame(schritt);
  }

  function neuMessen() {
    masse = messen();
    szene?.anpassen(masse);
    weiter();
  }

  async function ladeSzene() {
    try {
      const { baueSzene } = await import('./szene');
      tor.style.removeProperty('transform');
      masse = messen();
      szene = baueSzene(leinwand, TOR, maus ? 2 : 1.75);
      szene.anpassen(masse);
      zeichnen();
      hero.classList.add('hat-szene');
    } catch {
      // Kein WebGL: Die gezeichneten Flügel übernehmen
      szene = null;
      hero.classList.remove('hat-szene');
      zeichnen();
    }
  }

  leinwand.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    szene = null;
    hero.classList.remove('hat-szene');
    weiter();
  });
  new IntersectionObserver(([e]) => {
    sichtbar = e.isIntersecting;
    if (!sichtbar) film.zeige(false);
    weiter();
  }).observe(hero);
  new ResizeObserver(neuMessen).observe(buehne);
  document.fonts?.ready.then(neuMessen);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) film.zeige(false);
    weiter();
  });
  addEventListener('scroll', weiter, { passive: true });
  if (maus) {
    buehne.addEventListener('pointermove', (e) => {
      m.zx = (e.clientX / innerWidth) * 2 - 1;
      m.zy = 1 - (e.clientY / innerHeight) * 2;
      weiter();
    });
    buehne.addEventListener('pointerleave', () => {
      m.zx = m.zy = 0;
      weiter();
    });
  }

  zeichnen();
  // Erst nach dem ersten Bild: Überschrift und Knopf gehen vor
  const spaeter = () =>
    requestAnimationFrame(() =>
      setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(ladeSzene, { timeout: 1200 }) : void ladeSzene()), 60),
    );
  if (document.readyState === 'complete') spaeter();
  else addEventListener('load', spaeter, { once: true });
}
