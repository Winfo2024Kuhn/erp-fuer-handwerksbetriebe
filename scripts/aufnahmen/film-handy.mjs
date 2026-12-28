// Nimmt den Handy-Rundgang für den ersten Abschnitt aus der laufenden Demo auf (Start siehe demo.mjs): npm run film
// Braucht ffmpeg im PATH. Nach dem Vorbild von scripts/demo/rundgang-mobil-aufnehmen.mjs im ERP-Repo.
//
// Gefilmt wird nicht in Echtzeit: Das Skript geht Schritt für Schritt durch die App, wartet, bis die Ansicht steht,
// und macht Bildschirmfotos in voller Größe (1170 × 2532). Tipp-Kreis und Scrollen werden Bild für Bild mit 30 fps
// gerechnet, die Stoppuhr bekommt ein Bild je Sekunde.
import { execFileSync } from 'node:child_process';
import { HANDY, PROJEKT, handySeite, ruhig as warteAufRuhe, starteBrowser } from './demo.mjs';
import { baueFilm, fps } from './kodieren.mjs';

const psql = (sql) =>
  execFileSync('docker', ['compose', '-p', PROJEKT, 'exec', '-T', 'postgres', 'sh', '-c', 'psql -At -U "$POSTGRES_USER" -d "$POSTGRES_DB"'], { input: sql })
    .toString()
    .trim();
// Offene Buchungen von Jonas entfernen, sonst startet der Rundgang nicht auf der leeren Startseite
const offeneLoeschen = () =>
  psql("DELETE FROM zeitbuchung WHERE ende_zeit IS NULL AND mitarbeiter_id = (SELECT id FROM mitarbeiter WHERE vorname = 'Jonas' AND nachname = 'Beispiel');");
offeneLoeschen();

const browser = await starteBrowser();
const page = await handySeite(browser, HANDY.jonas);
page.setDefaultTimeout(120_000);
await warteAufRuhe(page, 1500);

const bilder = []; // { data, dauer } in Film-Sekunden
const cdp = await page.context().newCDPSession(page);
// Diese CDP-Sitzung sieht Playwrights Emulation nicht; ohne eigene Angabe kämen die Bilder nur 390 breit.
await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

const zeige = async (dauer) => {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
  bilder.push({ data, dauer });
};
const ruhig = () => warteAufRuhe(page, 400);

// Grauer Kreis wie "Berührungen anzeigen" auf dem Handy: erscheint auf der alten Ansicht,
// verblasst auf der neuen
const kreis = (x, y, p) => page.evaluate(({ x, y, p }) => {
  let d = document.getElementById('__tipp');
  if (!d) {
    d = document.createElement('div');
    d.id = '__tipp';
    Object.assign(d.style, {
      position: 'fixed', left: `${x - 22}px`, top: `${y - 22}px`, width: '44px', height: '44px',
      borderRadius: '50%', pointerEvents: 'none', zIndex: 2147483647,
      background: 'rgba(15, 23, 42, 0.18)', border: '2px solid rgba(255, 255, 255, 0.9)',
      boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.25)',
    });
    document.documentElement.appendChild(d);
  }
  if (p === null) { d.remove(); return; }
  d.style.transform = `scale(${0.7 + 0.8 * p})`;
  d.style.opacity = String(p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65);
}, { x, y, p });

const tippe = async (locator, danach) => {
  await locator.waitFor();
  await ruhig();
  const box = await locator.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const n = Math.round(0.45 * fps);
  const vorher = 4;
  for (let k = 0; k < vorher; k++) { await kreis(x, y, k / (n - 1)); await zeige(1 / fps); }
  await kreis(x, y, null);
  await locator.tap();
  await danach();
  await ruhig();
  for (let k = vorher; k < n; k++) { await kreis(x, y, k / (n - 1)); await zeige(1 / fps); }
  await kreis(x, y, null);
};

// Scrollen wie mit dem Finger, Bild für Bild. ziel: Element, das am Ende bei y (CSS-Pixel) steht.
const scrolle = async (ziel, y, dauer = 0.8) => {
  await ruhig();
  const { start, strecke } = await ziel.evaluate((el, y) => {
    const istScroller = (e) => e.scrollHeight > e.clientHeight + 5
      && (e === document.scrollingElement || /(auto|scroll)/.test(getComputedStyle(e).overflowY));
    let s = el.parentElement;
    while (s && !istScroller(s)) s = s.parentElement;
    window.__scroller = s ?? document.scrollingElement;
    return { start: window.__scroller.scrollTop, strecke: el.getBoundingClientRect().top - y };
  }, y);
  const n = Math.round(dauer * fps);
  for (let k = 1; k <= n; k++) {
    const x = k / n;
    const weg = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; // sanft an, sanft aus
    await page.evaluate((top) => { window.__scroller.scrollTop = top; }, Math.round(start + strecke * weg));
    await zeige(1 / fps);
  }
};

// Stoppuhr laufen lassen: je Sekunde ein Bild, aufgenommen gleich nach dem Umspringen
const uhr = () => page.evaluate(() => document.body.innerText.match(/\d\d:\d\d:\d\d/)?.[0] ?? null);
const zeigeMitUhr = async (sekunden) => {
  for (let i = 0; i < sekunden; i++) {
    const alt = await uhr();
    await page.waitForFunction((a) => document.body.innerText.match(/\d\d:\d\d:\d\d/)?.[0] !== a, alt);
    await zeige(1);
  }
};

const text = (t) => page.getByText(t, { exact: true });
try {
  await ruhig();
  await zeige(2);
  await tippe(text('Zeit erfassen'), () => text('Projekt auswählen').waitFor());
  await zeige(1.5);
  await tippe(page.getByText('Neubau Wohnanlage Hafen, Haus B').first(), () => text('Balkongeländer').waitFor());
  await zeige(1.2);
  await tippe(text('Balkongeländer'), () => text('Montage').waitFor());
  await zeige(1.2);
  await tippe(text('Montage'), () => page.getByText('Zeiterfassung starten').waitFor());
  await zeige(0.8);
  await tippe(page.getByText('Zeiterfassung starten'), () => page.getByText('Aktive Buchung').waitFor());
  await zeigeMitUhr(3);
  const salden = text('Saldenauswertung');
  await scrolle(salden, 844 - 105);
  await zeige(0.7);
  await tippe(salden, () => text('Gesamtsaldo').waitFor());
  await zeige(1.5);
  // Zum letzten vollen Monat blättern
  await tippe(page.locator('button:has(svg.lucide-chevron-left)').first(), () => page.waitForTimeout(600));
  await zeige(1.8);
  await scrolle(text('Gesamtsaldo'), 150, 1);
  await zeige(3);
} finally {
  offeneLoeschen(); // die eben gestartete Buchung
  await browser.close();
}

await baueFilm('rundgang', bilder, [300, 480, 780, 1170], { standbild: true });
