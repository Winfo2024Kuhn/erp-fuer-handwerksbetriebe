// Nimmt den Film für den Laptop im Abschnitt „Demo“ auf (Start siehe demo.mjs): npm run film
// Das Angebot im Dokumenteditor: erst der Briefkopf, dann fährt die Vorschau hinunter bis zur Fußzeile und zurück.
import { ANGEBOT_PROJEKT, melde, oeffneAngebot, pcSeite, starteBrowser } from './demo.mjs';
import { baueFilm, fps } from './kodieren.mjs';

const browser = await starteBrowser();
const sitzung = await melde(browser);
const hole = (pfad) => sitzung.pages()[0].evaluate((p) => fetch(p).then((a) => a.json()), pfad);
const alle = await hole('/api/projekte?size=200');
const projekt = (alle.content ?? alle.projekte ?? alle).find((p) => p.bauvorhaben === ANGEBOT_PROJEKT);
const [angebot] = await hole(`/api/ausgangs-dokumente/projekt/${projekt.id}`);

const seite = await pcSeite(browser, await sitzung.storageState(), { breite: 1440, hoehe: 900, dichte: 2 });
await oeffneAngebot(seite, projekt.id, angebot.id);

const bilder = [];
const zeige = async (dauer) => bilder.push({ data: (await seite.screenshot({ caret: 'hide' })).toString('base64'), dauer });
const rolle = (anteil) =>
  seite.evaluate((a) => {
    let el = document.querySelector('canvas');
    while (el.scrollHeight <= el.clientHeight + 5 || !/(auto|scroll)/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    el.scrollTop = Math.round(a * (el.scrollHeight - el.clientHeight));
  }, anteil);
const fahre = async (von, bis, dauer) => {
  const n = Math.round(dauer * fps);
  for (let k = 1; k <= n; k++) {
    const x = k / n;
    const weg = x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; // sanft an, sanft aus
    await rolle(von + (bis - von) * weg);
    await zeige(1 / fps);
  }
};
try {
  await zeige(3);
  await fahre(0, 1, 1.4);
  await zeige(3);
  await fahre(1, 0, 1.4);
  await zeige(0.6);
} finally {
  await browser.close();
}
await baueFilm('angebot-film', bilder, [720, 1080, 1600, 2160]);
