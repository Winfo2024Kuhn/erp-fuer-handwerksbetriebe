// Nimmt alle Bildschirmfotos der Website aus der laufenden Demo auf (Start siehe demo.mjs): npm run bilder [Name …]
//
// Jede Ansicht wird in jeder Dichte eigens fotografiert statt verkleinert. So bleiben Schrift und Linien auf jedem
// Bildschirm scharf. Ausschnitte sind echte Stellen aus der Oberfläche in der Größe, in der die Website sie zeigt.
// Maße und Dichten stehen danach in src/data/aufnahmen.json, daraus baut Aufnahme.astro das srcset.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { ANGEBOT_PROJEKT, BASIS, HANDY, ZIEL, handySeite, melde, oeffneAngebot, pcSeite, ruhig, starteBrowser } from './demo.mjs';

const LISTE = new URL('../../src/data/aufnahmen.json', import.meta.url).pathname;
const HAFEN = 'Neubau Wohnanlage Hafen, Haus B';
const LINDENHOF = 'Balkonanlage Lindenhof';
const ZAUN = 'Zaun Bauhof Musterdorf';

/** Reine Beispieldateien ohne Inhalt, damit der Ordner im Projekt so aussieht wie in einem Betrieb */
const DATEIEN = ['Stückliste Geländer.xlsx', 'BALKON 2.OG.SZA', 'Treppe Werkplan.tcd', 'Statik Balkon.pdf', 'Kalkulation.xlsx'];

const browser = await starteBrowser();
const sitzung = await melde(browser);
const buero = sitzung.pages()[0];

/** Fragt das Programm selbst ab, mit der Sitzung und dem Schutz-Token der Anmeldung */
const api = (pfad, daten) =>
  buero.evaluate(
    async ([pfad, daten]) => {
      const token = document.cookie.match(/XSRF-TOKEN=([^;]+)/)?.[1];
      let body;
      if (daten) {
        body = new FormData();
        for (const name of daten.dateien) body.append('datei', new File(['Beispiel'], name));
        body.append('gruppe', daten.gruppe);
      }
      const a = await fetch(pfad, { method: daten ? 'POST' : 'GET', body, headers: token ? { 'X-XSRF-TOKEN': decodeURIComponent(token) } : {} });
      if (!a.ok) throw new Error(`${pfad}: ${a.status}`);
      return a.json();
    },
    [pfad, daten],
  );

const alle = await api('/api/projekte?size=200');
const projekte = alle.content ?? alle.projekte ?? alle;
const nummer = (name) => {
  const id = projekte.find((p) => p.bauvorhaben === name)?.id;
  if (!id) throw new Error(`Projekt „${name}“ fehlt in der Demo`);
  return id;
};
const vorhanden = (await api(`/api/projekte/${nummer(HAFEN)}/dokumente`)).map((d) => d.originalDateiname);
const fehlt = DATEIEN.filter((d) => !vorhanden.includes(d));
if (fehlt.length) await api(`/api/projekte/${nummer(HAFEN)}/dokumente`, { dateien: fehlt, gruppe: 'PLANUNGSDOKUMENTE' });

// Volles Postfach aufräumen, wie im Alltag: abgehakt wird über den Knopf im Programm
await buero.goto(`${BASIS}/benachrichtigungen`);
await ruhig(buero);
for (const thema of ['Zeiten prüfen', 'Posteingänge', 'Geschäft']) {
  const knopf = buero.locator('section, div').filter({ has: buero.getByRole('heading', { name: thema }) }).last().locator('xpath=ancestor-or-self::*[.//button[contains(., "Alle erledigt")]][1]').getByRole('button', { name: 'Alle erledigt' });
  if (await knopf.count()) {
    await knopf.first().click();
    await buero.waitForTimeout(1200);
  }
}
const sitzungsdaten = await sitzung.storageState();

// ---------- Ansichten ----------

const oeffneProjekt = (name, reiter) => async (s) => {
  await s.goto(`${BASIS}/projekte?projektId=${nummer(name)}`);
  await s.getByRole('heading', { name }).first().waitFor();
  await ruhig(s);
  if (reiter) {
    await s.getByText(new RegExp(`^${reiter}`)).first().click();
    await ruhig(s);
  }
};
const oeffnePlaene = async (s) => {
  await oeffneProjekt(HAFEN, 'Dateien')(s);
  await s.getByText('Planungsdokumente').first().click();
  await ruhig(s, 900);
};
const oeffneJahr = async (s) => {
  await s.goto(`${BASIS}/analyse`);
  await s.getByText('Top 10 Kunden').first().waitFor();
  await ruhig(s, 1500);
};
const oeffneTagebuch = async (s) => {
  await s.goto(`${BASIS}/zeiterfassung/projekte/${nummer(LINDENHOF)}/notizen`);
  await s.getByText('Montagetreppe gesetzt').waitFor();
  await ruhig(s);
};
const angebote = await api(`/api/ausgangs-dokumente/projekt/${nummer(ANGEBOT_PROJEKT)}`);
const angebotId = angebote[0].id;

/** Nächster umgebender Kasten mit runden Ecken */
const kasten = (ort) =>
  ort.first().evaluateHandle((el) => {
    while (el && parseFloat(getComputedStyle(el).borderRadius) < 6) el = el.parentElement;
    return el;
  });
const lage = async (griff) => griff.evaluate((el) => ({ ...el.getBoundingClientRect().toJSON(), radius: parseFloat(getComputedStyle(el).borderRadius) }));
const ausschnitt = (l, t, r, b, radius = 0) => ({ x: l, y: t, width: r - l, height: b - t, radius });

const PC = { breite: 1440, hoehe: 900 };
const VOLL = [1, 2, 3];
const TEIL = [2, 3];
/** Kleine Karten, die am Tablet größer stehen als im Programm */
const KARTE = [2, 4];

const ansichten = {
  // Ganze Bildschirme
  projekt: { pc: PC, dichten: VOLL, oeffne: oeffneProjekt(HAFEN) },
  angebot: { pc: PC, dichten: VOLL, oeffne: (s) => oeffneAngebot(s, nummer(ANGEBOT_PROJEKT), angebotId) },
  'handy-projekte': {
    handy: HANDY.jonas,
    dichten: TEIL,
    oeffne: async (s) => {
      await s.getByText('Zeit erfassen', { exact: true }).tap();
      await s.getByText(HAFEN).first().waitFor();
      await ruhig(s);
    },
  },
  'handy-stundenkonto': {
    handy: HANDY.jonas,
    dichten: TEIL,
    oeffne: async (s) => {
      await s.getByText('Saldenauswertung').tap();
      await s.getByText('Gesamtsaldo').waitFor();
      await s.locator('button:has(svg.lucide-chevron-left)').first().tap();
      await ruhig(s);
    },
  },

  // Ausschnitte für den PC
  nachkalkulation: {
    pc: { breite: 1000, hoehe: 1500 },
    dichten: TEIL,
    oeffne: oeffneProjekt(ZAUN),
    zeige: async (s) => {
      const oben = await lage(await kasten(s.getByRole('heading', { name: ZAUN })));
      const ende = await lage(await kasten(s.getByText('Oberfläche', { exact: true })));
      const letzte = await s.getByText('Oberfläche', { exact: true }).first().evaluate((el) => {
        let e = el;
        while (!/Paul Platzhalter/.test(e.innerText)) e = e.parentElement;
        return e.getBoundingClientRect().bottom;
      });
      return ausschnitt(oben.left - 20, oben.top - 20, oben.right, Math.min(letzte, ende.bottom));
    },
  },
  dateien: {
    pc: { breite: 1000, hoehe: 1700 },
    dichten: TEIL,
    oeffne: oeffnePlaene,
    zeige: async (s) => {
      const von = await lage(await kasten(s.getByText('Bilder', { exact: true })));
      const bis = await lage(await kasten(s.getByText('Dokumentation 1090')));
      return ausschnitt(von.left - 16, von.top - 16, von.right + 16, bis.bottom + 16);
    },
  },
  jahr: {
    pc: { breite: 1280, hoehe: 2600 },
    dichten: TEIL,
    oeffne: oeffneJahr,
    zeige: async (s) => {
      const oben = await lage(await kasten(s.getByText('Gestellte Kundenrechnungen')));
      const links = await lage(await kasten(s.getByText('Bezahlte Eingangsrechnungen')));
      const karte = await lage(await kasten(s.getByText('Top 10 Kunden')));
      const dritte = await s.locator('tr', { hasText: 'Familie Muster' }).first().boundingBox();
      return ausschnitt(links.left - 28, oben.top - 28, karte.right + 28, dritte.y + dritte.height);
    },
  },

  // Bautagebuch: drei Einträge, wie die Leute sie am Handy sehen
  ...Object.fromEntries(
    [
      ['tagebuch-1', 'Rohbau fertig', HANDY.max],
      ['tagebuch-2', 'Montagetreppe gesetzt', HANDY.max],
      ['tagebuch-3', 'Alle Balkone montiert', HANDY.jonas],
    ].map(([name, text, wer]) => [
      name,
      { handy: wer, hoehe: 1600, dichten: KARTE, oeffne: oeffneTagebuch, zeige: async (s) => lage(await kasten(s.getByText(text))) },
    ]),
  ),

  // Ausschnitte für Handy und Tablet
  kennzahlen: {
    pc: { breite: 1000, hoehe: 900 },
    dichten: TEIL,
    oeffne: oeffneProjekt(ZAUN),
    zeige: async (s) => {
      const von = await s.getByText('Arbeitskosten', { exact: true }).first().boundingBox();
      const bis = await s.getByText('Gewinn', { exact: true }).first().boundingBox();
      return ausschnitt(von.x - 30, von.y - 20, bis.x + bis.width + 48, von.y + 62);
    },
  },
  stunden: {
    pc: { breite: 500, hoehe: 2400 },
    dichten: TEIL,
    oeffne: oeffneProjekt(ZAUN),
    zeige: async (s) => {
      const k = await lage(await kasten(s.getByText('Zaunanlage', { exact: true })));
      const zweite = await s.getByText('Oberfläche', { exact: true }).first().evaluate((el) => {
        let e = el;
        while (!/Paul Platzhalter/.test(e.innerText)) e = e.parentElement;
        return e.getBoundingClientRect().bottom;
      });
      return ausschnitt(k.left, k.top, k.right, zweite, k.radius);
    },
  },
  positionen: {
    pc: { breite: 1280, hoehe: 1000 },
    dichten: TEIL,
    oeffne: (s) => oeffneAngebot(s, nummer(ANGEBOT_PROJEKT), angebotId),
    zeige: async (s) => {
      // Die Bezeichnungen sind Eingabefelder, deshalb über ihren Wert gesucht
      const feld = (wert) => s.locator(`input[value^="${wert}"]`);
      const name = await feld('Balkongeländer').boundingBox();
      const erste = await lage(await kasten(feld('Balkongeländer')));
      const letzte = await lage(await kasten(feld('Anfahrt')));
      const preis = await s.getByText('3.485,00').first().boundingBox();
      return ausschnitt(name.x - 64, erste.top + 1, preis.x + preis.width + 16, letzte.bottom - 1);
    },
  },
  // Das ganze Blatt aus der Vorschau, vom Briefkopf bis zur Fußzeile
  bogen: {
    pc: { breite: 1000, hoehe: 1000 },
    dichten: TEIL,
    oeffne: (s) => oeffneAngebot(s, nummer(ANGEBOT_PROJEKT), angebotId),
    zeige: async (s) => lage(s.locator('canvas').first()),
  },
  'dateien-klein': {
    pc: { breite: 390, hoehe: 2400 },
    dichten: KARTE,
    oeffne: oeffnePlaene,
    zeige: async (s) => {
      const k = await lage(await kasten(s.getByText('Planungsdokumente')));
      // Bis unter die zweite Reihe
      const reihe = await lage(s.getByText('BALKON 2.OG.SZA').first());
      return ausschnitt(k.left, k.top, k.right, reihe.bottom + 30, k.radius);
    },
  },
  'jahr-klein': {
    pc: { breite: 390, hoehe: 2400 },
    dichten: KARTE,
    oeffne: oeffneJahr,
    zeige: async (s) => {
      const oben = await lage(await kasten(s.getByText('Gestellte Kundenrechnungen')));
      const links = await lage(await kasten(s.getByText('Laut Lohnabrechnung')));
      return ausschnitt(links.left - 12, oben.top - 12, oben.right + 12, links.bottom + 12);
    },
  },
};

// ---------- Aufnehmen ----------

mkdirSync(ZIEL, { recursive: true });
const gewaehlt = process.argv.slice(2);
const liste = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, 'utf8')) : {};
for (const name of Object.keys(liste)) if (!ansichten[name]) delete liste[name];

/** Runde Ecken der Karte freistellen, damit kein Rest vom Hintergrund mitkommt */
const maske = (b, h, r) => Buffer.from(`<svg width="${b}" height="${h}"><rect width="${b}" height="${h}" rx="${r}" ry="${r}"/></svg>`);

async function nimmAuf(name, dichte) {
  const a = ansichten[name];
  const s = a.handy ? await handySeite(browser, a.handy, { dichte, hoehe: a.hoehe }) : await pcSeite(browser, sitzungsdaten, { ...a.pc, dichte });
  s.setDefaultTimeout(45_000);
  try {
    await a.oeffne(s);
    const z = a.zeige ? await a.zeige(s) : null;
    // Auf ganze Pixel, sonst bekämen die Ränder einen halbdurchsichtigen Saum
    const clip = z && { x: Math.round(z.x), y: Math.round(z.y), width: Math.round(z.width), height: Math.round(z.height) };
    let bild = sharp(await s.screenshot({ clip: clip ?? undefined, animations: 'disabled', caret: 'hide' }));
    const { width, height } = await bild.metadata();
    if (z?.radius) bild = bild.ensureAlpha().composite([{ input: maske(width, height, z.radius * dichte), blend: 'dest-in' }]);
    await bild.webp({ lossless: true, effort: 6 }).toFile(join(ZIEL, `${name}-${width}.webp`));
    return { breite: width, hoehe: height };
  } finally {
    await s.context().close();
  }
}

const auftraege = Object.entries(ansichten)
  .filter(([name]) => !gewaehlt.length || gewaehlt.includes(name))
  .flatMap(([name, a]) => a.dichten.map((d) => [name, d]));
const fertig = {};
const fehler = [];
await Promise.all(
  Array.from({ length: 5 }, async () => {
    for (let auftrag; (auftrag = auftraege.shift()); ) {
      const [name, dichte] = auftrag;
      try {
        const masse = await nimmAuf(name, dichte);
        (fertig[name] ??= []).push(masse);
      } catch (e) {
        fehler.push(`${name} @${dichte}: ${e.message.split('\n').slice(0, 4).join(' ')}`);
      }
    }
  }),
);
await browser.close();

for (const [name, g] of Object.entries(fertig)) {
  g.sort((a, b) => a.breite - b.breite);
  const gross = g.at(-1);
  liste[name] = { breite: gross.breite, hoehe: gross.hoehe, breiten: g.map((x) => x.breite) };
  console.log(name, g.map((x) => `${x.breite}×${x.hoehe}`).join(', '));
}
const sortiert = Object.fromEntries(Object.keys(ansichten).filter((n) => liste[n]).map((n) => [n, liste[n]]));
writeFileSync(LISTE, `${JSON.stringify(sortiert, null, 2)}\n`);
if (fehler.length) {
  console.error(`Nicht aufgenommen:\n- ${fehler.join('\n- ')}`);
  process.exit(1);
}
