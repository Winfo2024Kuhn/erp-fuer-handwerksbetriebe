// Demo-Daten für die nachgebauten Ausschnitte aus dem Programm. Keine echten Kunden.
import { BREITE, STUNDENSATZ, alsEuro, kalkuliere } from '../scripts/rechner/kalkulation';

const k = kalkuliere(BREITE.start);
const netto = 11910;
const stunden = (n: number) => `${n.toFixed(2)} h`;
const zeile = (name: string, h: number) => ({ name, stunden: stunden(h), euro: alsEuro(h * STUNDENSATZ), anteil: h / k.stunden });
const [fertigung, montage, planung] = k.gaenge;

// Ansicht wie im PC-Programm
export const projekt = {
  titel: 'Zaun und Hoftor',
  kunde: 'Familie Mustermann',
  adresse: 'Musterweg 1, 12345 Beispielstadt',
  nummer: '2026/10/00012',
  kennzahlen: [
    { name: 'Brutto', wert: '14.172,90 €' },
    { name: 'Netto', wert: alsEuro(netto) },
    { name: 'Arbeitskosten', wert: alsEuro(k.arbeitskosten) },
    { name: 'Material', wert: alsEuro(k.material) },
    { name: 'Gewinn', wert: alsEuro(netto - k.summe), gut: true },
  ],
  gruppe: zeile('mit Blechfüllung', k.stunden),
  arbeitsgaenge: [
    { ...zeile(fertigung.name, fertigung.stunden), leute: [zeile('Jonas Beispiel', 22), zeile('Lena Probe', 16)] },
    { ...zeile(montage.name, montage.stunden), leute: [zeile('Jonas Beispiel', 12), zeile('Lena Probe', 12)] },
    { ...zeile(planung.name, planung.stunden), leute: [] },
  ],
};

// Einträge wie im Bautagebuch der Handy-App
export const eintraege = [
  { wer: 'Paul Platzhalter', wann: '30.09.2026 15:42', privat: false, text: ['Aufmaß am 30.09.26.'], fotos: 0 },
  { wer: 'Lena Probe', wann: '01.10.2026 09:49', privat: false, text: ['Drückergarnitur nach Besprechung.'], fotos: 2 },
  {
    wer: 'Jonas Beispiel',
    wann: '30.10.2026 11:47',
    privat: true,
    text: ['Schlüssel nicht gleichschließend.', 'Außen Zylinder mit Aufbohrschutz.', 'Schnepper für E-Öffner mitbestellen.'],
    fotos: 0,
  },
];

// Reiter „Dateien“ wie im PC-Programm
export const ordner = [
  { name: 'Bilder', anzahl: 13 },
  { name: 'Geschäftsdokumente', anzahl: 8 },
];
export const dateien = [
  { logo: 'datei-excel', name: 'Stückliste Geländer.xlsx', info: '14.10.2026 · Lena Probe' },
  { logo: 'datei-hicad', name: 'BALKON 2.OG.SZA', info: '12.10.2026 · Jonas Beispiel' },
  { logo: 'datei-pdf', name: 'Statik Balkon.pdf', info: '9.10.2026' },
  { logo: 'datei-tenado', name: 'Treppe Werkplan.tcd', info: '7.10.2026 · Lena Probe' },
  { logo: 'datei-excel', name: 'Kalkulation.xlsx', info: '28.9.2026 · Jonas Beispiel' },
  { logo: 'datei-pdf', name: 'Architektenplan.pdf', info: '20.9.2026' },
];

// Angebot und Jahreszahlen wie auf den Bildschirmfotos dokumenteditor.webp und erfolgsanalyse.webp
export const angebot = {
  positionen: [
    { name: 'Vordach Stahl/VSG 2,0 x 1,2 m', preis: '2.380,00 €' },
    { name: 'Edelstahl-Handlauf Ø 42,4 mm', preis: '145,00 €' },
  ],
  netto: '2.525,00 €',
  umsatzsteuer: '479,75 €',
  brutto: '3.004,75 €',
};
export const jahr = {
  gewinn: '13.175,60 €',
  brutto: '131.459,60 €',
  netto: '110.470,25 €',
  arbeit: '62.919,65 €',
  kosten: '97.294,65 €',
  kunden: [
    { name: 'Wohnbau Exempel GmbH', netto: '21.123,99 €', gewinn: '5.143,09 €' },
    { name: 'Autohaus Platzhalter', netto: '7.812,00 €', gewinn: '192,60 €' },
    { name: 'Anna Exempel', netto: '4.335,00 €', gewinn: '1.332,50 €' },
  ],
};
