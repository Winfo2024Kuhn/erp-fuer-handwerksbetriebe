// Gemeinsames für die Aufnahmen aus dem Programm: Verbindung zur Demo, Anmeldung am PC und am Handy.
//
// Aufgenommen wird nur aus der Demo mit erfundenen Daten, nie aus einem echten Betrieb. So startet eine eigene Demo,
// ohne eine vorhandene anzufassen (Paket aus dem ERP-Repo, Images fertig aus der Registry):
//   1. scripts/demo/paket/docker-compose.yml in einen leeren Ordner kopieren
//   2. dort "name:" auf web-aufnahme und die Ports auf 127.0.0.1:8180:8080 und 127.0.0.1:8125:8025 ändern
//   3. docker compose up -d --wait && docker compose run --rm daten && docker compose restart app
// Danach hier: npm run bilder und npm run film. Aufräumen im selben Ordner: docker compose --profile laden down -v
import { chromium } from 'playwright-core';

export const BASIS = process.env.DEMO_URL ?? 'http://localhost:8180';
export const PROJEKT = process.env.DEMO_PROJEKT ?? 'web-aufnahme';
export const ZIEL = new URL('../../public/img/programm/', import.meta.url).pathname;

if (!['localhost', '127.0.0.1'].includes(new URL(BASIS).hostname)) {
  throw new Error('Aufnahmen nur aus einer Demo auf diesem Rechner (DEMO_URL).');
}

// Öffentlich bekannte Zugänge der Demo, siehe scripts/demo/README.md im ERP-Repo
const KONTO = { name: 'demo', passwort: 'demo123' };
export const HANDY = {
  jonas: 'de300000-0000-4000-8000-000000000001',
  max: 'de300000-0000-4000-8000-000000000002',
};

const DEUTSCH = { locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: 'block' };

export const starteBrowser = () => chromium.launch({ channel: 'chrome', args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });

/** Meldet sich einmal an und gibt die Sitzung zurück, damit alle Aufnahmen sie teilen. */
export async function melde(browser) {
  const kontext = await browser.newContext(DEUTSCH);
  const seite = await kontext.newPage();
  await seite.goto(`${BASIS}/login`);
  await seite.locator('input').first().fill(KONTO.name);
  await seite.locator('input[type=password]').first().fill(KONTO.passwort);
  await seite.keyboard.press('Enter');
  await seite.waitForURL('**/projekte**');
  return kontext;
}

export async function pcSeite(browser, sitzung, { breite, hoehe, dichte }) {
  const kontext = await browser.newContext({
    ...DEUTSCH,
    viewport: { width: breite, height: hoehe },
    deviceScaleFactor: dichte,
    reducedMotion: 'reduce',
    storageState: sitzung,
  });
  return kontext.newPage();
}

/** iPhone-Größe mit Touch, also ohne Mauszeiger */
export async function handySeite(browser, code, { dichte = 3, hoehe = 844 } = {}) {
  const kontext = await browser.newContext({
    ...DEUTSCH,
    viewport: { width: 390, height: hoehe },
    deviceScaleFactor: dichte,
    isMobile: true,
    hasTouch: true,
  });
  const seite = await kontext.newPage();
  await seite.goto(`${BASIS}/zeiterfassung/#token=${encodeURIComponent(code)}`);
  await seite.getByText(/^Servus/).waitFor();
  return seite;
}

/** Wartet, bis die Ansicht steht: nichts lädt, alle Bilder sind da, Übergänge sind vorbei */
export async function ruhig(seite, ms = 500) {
  await seite.waitForLoadState('networkidle').catch(() => {});
  await seite.waitForFunction(() => !document.querySelector('.animate-spin') && [...document.images].every((b) => b.complete || b.loading === 'lazy'), null, {
    timeout: 60_000,
  });
  await seite.evaluate(() => document.fonts.ready);
  await seite.waitForTimeout(ms);
}

/** Das Angebot, das die Website zeigt: gespeichert, mit Nummer, Anrede und vier Positionen */
export const ANGEBOT_PROJEKT = 'Balkongeländer und Vordach Familie Muster';

/**
 * Öffnet das Angebot im Dokumenteditor und wartet auf den fertigen Bogen: Die Vorschau muss oben rechts das Logo
 * und unten die Fußzeile der Formular-Vorlage „Standard“ zeigen. Fehlt der Bogen, gibt es kein Bild.
 */
export async function oeffneAngebot(seite, projektId, dokumentId) {
  await seite.goto(`${BASIS}/dokument-editor?projektId=${projektId}&dokumentId=${dokumentId}`);
  await ruhig(seite, 2500);
  const bogen = () => {
    const blatt = document.querySelector('canvas');
    if (!blatt?.width) return false;
    /** Anteil der Bildpunkte im Streifen, auf die die Prüfung zutrifft */
    const zaehle = (x, y, b, h, trifft) => {
      const d = blatt.getContext('2d').getImageData(blatt.width * x, blatt.height * y, blatt.width * b, blatt.height * h).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] && trifft(d[i], d[i + 1], d[i + 2])) n++;
      return n / (d.length / 4);
    };
    const logo = zaehle(0.55, 0.02, 0.4, 0.12, (r, g, b) => r > 180 && g < 90 && b < 120);
    const fuss = zaehle(0.05, 0.9, 0.9, 0.09, (r, g, b) => r + g + b < 520);
    return logo > 0.01 && fuss > 0.002;
  };
  await seite.waitForFunction(bogen, null, { timeout: 45_000 }).catch(() => {
    throw new Error('Angebot ohne Briefbogen: Logo oder Fußzeile der Formular-Vorlage „Standard“ fehlt in der Vorschau');
  });
}
