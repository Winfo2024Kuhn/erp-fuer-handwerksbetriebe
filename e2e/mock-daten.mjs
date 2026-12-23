/** Erfundene Angebote für den ERP-Nachbau. Der erste Block der uuid bestimmt den Fall. */
const FAELLE = {
  a0000000: 'offen', // § 19 UStG, feste Positionen
  a0000001: 'auswahl', // Varianten und zusätzliche Leistungen, § 19 UStG
  a0000002: 'rabatt', // Pauschalrabatt, 19 % MwSt., Abschnitt, Positionsrabatt
  a0000003: 'nur-pdf', // ohne Positionen, Seite zeigt das PDF
  a0000004: 'angenommen',
  a0000005: 'abgelaufen',
  a0000006: 'zurueckgezogen',
  a0000007: 'unbekannt',
  a0000008: 'ohne-email',
  a0000009: 'erp-fehler',
  a000000a: 'haengt',
};

/** Vollständige uuid zu einem Fall, z. B. `uuidFuer('auswahl')`. `nr` liefert unabhängige Freigaben. */
export function uuidFuer(fall, nr = 1) {
  const block = Object.keys(FAELLE).find((k) => FAELLE[k] === fall);
  return `${block}-1111-4111-8111-${String(nr).padStart(12, '0')}`;
}

export const szenario = (uuid) => FAELLE[uuid.slice(0, 8)] ?? 'offen';

/** Ein-Seiten-PDF mit gültiger xref-Tabelle, damit der Betrachter im Browser es anzeigt. */
function bauePdf() {
  const inhalt = 'BT /F1 22 Tf 60 760 Td (Angebot AN-2026-0815 / Testdokument) Tj ET';
  const objekte = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${inhalt.length}>>stream\n${inhalt}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let pdf = '%PDF-1.4\n';
  const stellen = objekte.map((o, i) => {
    const stelle = pdf.length;
    pdf += `${i + 1} 0 obj${o}endobj\n`;
    return stelle;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${stellen.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}`;
  return Buffer.from(`${pdf}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
}
export const PDF = bauePdf();

const position = (pos, text, menge, einheit, einzelpreis, extra = {}) => ({
  blockId: `blk-${pos}`,
  typ: 'SERVICE',
  pos,
  bezeichnung: `INTERN ${pos}`, // Interner Kurztext, darf auf der Seite nicht auftauchen.
  beschreibungHtml: text,
  menge,
  einheit,
  einzelpreisNetto: einzelpreis,
  rabattProzent: null,
  gesamtpreisNetto: menge * einzelpreis,
  optional: false,
  alternativGruppe: null,
  sectionLabel: null,
  children: null,
  ...extra,
});

const FEST = [
  position('1', '<p><strong>Einrichtung</strong> auf Ihrem Rechner im Büro</p><ul><li>Firmendaten, Briefpapier und Postfächer</li><li>Sicherung und Handy-Zugang</li></ul>', 24, 'Std', 80),
  position('2', '<p>Schulung für Büro und Werkstatt</p><script>alert(1)</script>', 8, 'Std', 80),
];

const POSITIONEN = {
  auswahl: [
    ...FEST,
    position('3', '<p>Betreuung nach Aufwand</p>', 1, 'Std', 80, { optional: true, alternativGruppe: 'Betreuung' }),
    position('4', '<p>Betreuung als Monatspauschale, erstes Vierteljahr</p>', 3, 'Mon', 120, { optional: true, alternativGruppe: 'Betreuung' }),
    position('5', '<p>Übernahme der Kundendaten aus dem alten Programm</p>', 6, 'Std', 80, { optional: true }),
  ],
  rabatt: [
    {
      ...position('A', null, 1, '', 0),
      typ: 'SECTION_HEADER',
      sectionLabel: 'Einrichtung vor Ort',
      gesamtpreisNetto: null,
      children: [FEST[0], position('2', '<p>Schulung</p>', 8, 'Std', 80, { rabattProzent: 10, gesamtpreisNetto: 576 })],
    },
  ],
  'nur-pdf': null,
};

export function baueAnsicht(uuid, z) {
  const fall = szenario(uuid);
  const positionen = fall in POSITIONEN ? POSITIONEN[fall] : FEST;
  const mitSteuer = fall === 'rabatt';
  const basisNetto = positionen === null ? null : mitSteuer ? 2371.2 : 2560; // 2496 abzüglich 5 %
  const basisBrutto = basisNetto === null ? null : mitSteuer ? 2821.73 : basisNetto;
  const tag = (versatz) => new Date(Date.now() + versatz * 86_400_000).toISOString().slice(0, 10);
  return {
    uuid,
    status: z.status,
    dokumentNummer: 'AN-2026-0815',
    dokumentArt: 'Angebot',
    dokumentBetrag: basisBrutto ?? 2560,
    bauvorhaben: 'Einrichtung Handwerkerprogramm',
    kundeName: 'Max Mustermann',
    kundeEmail: 'max.mustermann@example.com',
    erstelltAm: `${tag(-5)}T09:00:00`,
    ablaufDatum: z.status === 'EXPIRED' ? `${tag(-2)}T23:59:59` : `${tag(30)}T23:59:59`,
    akzeptiertAm: z.akzeptiertAm,
    abgelaufen: z.status === 'EXPIRED',
    pdfPfad: 'angebot.pdf',
    positionen,
    basisNetto,
    basisBrutto,
    mwstProzent: mitSteuer ? 19 : 0,
    hatAlternativen: fall === 'auswahl',
    globalRabattProzent: mitSteuer ? 5 : null,
    vortextHtml: positionen && '<p>Guten Tag Herr Mustermann,</p><p>wie besprochen biete ich Ihnen die Einrichtung an.</p>',
    nachtextHtml: positionen && '<p>Der Termin wird nach dem Auftrag gemeinsam festgelegt.</p>',
  };
}
