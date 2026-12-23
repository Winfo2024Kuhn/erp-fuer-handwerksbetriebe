import { describe, expect, it } from 'vitest';
import {
  alternativGruppen,
  auswaehlbarePositionen,
  berechneBrutto,
  berechneNetto,
  formatiereEuro,
  formatiereProzent,
  globalRabattAnsicht,
  listenpreisNetto,
  mengenZeile,
  offeneAlternativGruppen,
  gruppiereFuerAnzeige,
  zwischensummeNetto,
  type FreigabePosition,
} from './freigabe-positionen';

const service = (
  blockId: string,
  gesamtpreisNetto: number,
  extra: Partial<FreigabePosition> = {},
): FreigabePosition => ({
  blockId,
  typ: 'SERVICE',
  pos: null,
  bezeichnung: blockId,
  beschreibungHtml: null,
  menge: 1,
  einheit: 'Stk',
  einzelpreisNetto: gesamtpreisNetto,
  rabattProzent: null,
  gesamtpreisNetto,
  optional: false,
  alternativGruppe: null,
  sectionLabel: null,
  children: null,
  ...extra,
});

const section = (blockId: string, children: FreigabePosition[]): FreigabePosition => ({
  ...service(blockId, 0),
  typ: 'SECTION_HEADER',
  sectionLabel: blockId,
  menge: null,
  einzelpreisNetto: null,
  gesamtpreisNetto: null,
  children,
});

describe('auswaehlbarePositionen', () => {
  it('liefert nur optionale SERVICE-Positionen', () => {
    const positionen = [
      service('fest', 100),
      service('opt', 50, { optional: true }),
    ];
    expect(auswaehlbarePositionen(positionen).map((p) => p.blockId)).toEqual(['opt']);
  });

  it('findet optionale Positionen auch innerhalb eines Bauabschnitts', () => {
    const positionen = [
      section('abschnitt', [service('fest', 100), service('opt-innen', 80, { optional: true })]),
    ];
    expect(auswaehlbarePositionen(positionen).map((p) => p.blockId)).toEqual(['opt-innen']);
  });

  it('ignoriert optionale Bloecke ohne blockId, weil sie nicht referenzierbar sind', () => {
    const positionen = [service('ok', 10, { optional: true }), service('x', 20, { optional: true, blockId: null })];
    expect(auswaehlbarePositionen(positionen).map((p) => p.blockId)).toEqual(['ok']);
  });

  it('ignoriert nicht-SERVICE-Bloecke, auch wenn sie optional markiert sind', () => {
    const positionen = [service('text', 0, { optional: true, typ: 'TEXT' })];
    expect(auswaehlbarePositionen(positionen)).toEqual([]);
  });
});

describe('alternativGruppen', () => {
  it('fasst Positionen derselben Gruppe zusammen und behaelt ihre Reihenfolge', () => {
    const positionen = [
      service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' }),
      service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' }),
    ];
    const gruppen = alternativGruppen(positionen);
    expect(gruppen).toHaveLength(1);
    expect(gruppen[0].name).toBe('gelaender');
    expect(gruppen[0].positionen.map((p) => p.blockId)).toEqual(['v2a', 'verzinkt']);
  });

  it('haelt mehrere Gruppen auseinander', () => {
    const positionen = [
      service('a1', 10, { optional: true, alternativGruppe: 'a' }),
      service('b1', 20, { optional: true, alternativGruppe: 'b' }),
      service('a2', 30, { optional: true, alternativGruppe: 'a' }),
    ];
    expect(alternativGruppen(positionen).map((g) => g.name)).toEqual(['a', 'b']);
    expect(alternativGruppen(positionen)[0].positionen.map((p) => p.blockId)).toEqual(['a1', 'a2']);
  });

  it('nimmt gruppenlose Zusatzpositionen nicht auf', () => {
    const positionen = [service('zusatz', 40, { optional: true })];
    expect(alternativGruppen(positionen)).toEqual([]);
  });
});

describe('berechneNetto', () => {
  const positionen = [
    service('fest', 8260),
    service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' }),
    service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' }),
    service('beschichtung', 1040, { optional: true }),
  ];

  it('ist ohne Auswahl genau der Basisbetrag', () => {
    expect(berechneNetto(8260, positionen, new Set())).toBe(8260);
  });

  it('addiert eine gewaehlte Zusatzposition', () => {
    expect(berechneNetto(8260, positionen, new Set(['beschichtung']))).toBe(9300);
  });

  it('addiert die gewaehlte Variante einer Alternativgruppe', () => {
    expect(berechneNetto(8260, positionen, new Set(['v2a', 'beschichtung']))).toBe(12480);
  });

  it('ignoriert IDs, die zu keiner waehlbaren Position gehoeren', () => {
    expect(berechneNetto(8260, positionen, new Set(['fest', 'erfunden']))).toBe(8260);
  });

  it('behandelt eine fehlende Basis als null', () => {
    expect(berechneNetto(null, positionen, new Set(['beschichtung']))).toBe(1040);
  });
});

describe('berechneBrutto', () => {
  it('schlaegt die Mehrwertsteuer auf', () => {
    expect(berechneBrutto(10000, 19)).toBe(11900);
  });

  it('rundet kaufmaennisch auf Cent', () => {
    expect(berechneBrutto(10487.39, 19)).toBe(12479.99);
  });

  it('rundet die Haelfte auf', () => {
    expect(berechneBrutto(1.005, 0)).toBe(1.01);
  });

  it('faellt ohne MwSt-Satz auf den Nettobetrag zurueck', () => {
    expect(berechneBrutto(500, null)).toBe(500);
  });
});

describe('formatiereEuro', () => {
  it('formatiert deutsch mit Tausenderpunkt und Euro-Zeichen', () => {
    expect(formatiereEuro(12480)).toBe('12.480,00 €');
  });

  it('liefert einen leeren Text, wenn kein Betrag vorliegt', () => {
    expect(formatiereEuro(null)).toBe('');
  });

  it('zeigt die Null als Betrag, nicht als leeren Text', () => {
    expect(formatiereEuro(0)).toBe('0,00 €');
  });

  it('stellt ein Plus voran, wenn es als Zuschlag ausgewiesen wird', () => {
    expect(formatiereEuro(1040, { mitVorzeichen: true })).toBe('+ 1.040,00 €');
  });
});

describe('gruppiereFuerAnzeige', () => {
  it('laesst gewoehnliche Bloecke einzeln stehen', () => {
    const positionen = [service('fest', 100), service('text', 0, { typ: 'TEXT' })];
    expect(gruppiereFuerAnzeige(positionen)).toEqual([
      { art: 'block', block: positionen[0] },
      { art: 'block', block: positionen[1] },
    ]);
  });

  it('legt eine Zusatzposition in einen eigenen Kasten', () => {
    const zusatz = service('zusatz', 50, { optional: true });
    expect(gruppiereFuerAnzeige([zusatz])).toEqual([{ art: 'zusatz', positionen: [zusatz] }]);
  });

  it('fasst aufeinanderfolgende Zusatzpositionen zu einem Kasten zusammen', () => {
    const a = service('beschichtung', 1040, { optional: true });
    const b = service('schulung', 380, { optional: true });
    expect(gruppiereFuerAnzeige([a, b])).toEqual([{ art: 'zusatz', positionen: [a, b] }]);
  });

  it('trennt Zusatzpositionen, zwischen denen eine feste Leistung steht', () => {
    const a = service('beschichtung', 1040, { optional: true });
    const fest = service('fest', 100);
    const b = service('schulung', 380, { optional: true });
    expect(gruppiereFuerAnzeige([a, fest, b])).toEqual([
      { art: 'zusatz', positionen: [a] },
      { art: 'block', block: fest },
      { art: 'zusatz', positionen: [b] },
    ]);
  });

  it('haelt den Zusatzkasten zusammen, wenn dazwischen nur eine hochgezogene Variante steht', () => {
    const v2a = service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' });
    const a = service('beschichtung', 1040, { optional: true });
    const verzinkt = service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' });
    const b = service('schulung', 380, { optional: true });
    expect(gruppiereFuerAnzeige([v2a, a, verzinkt, b])).toEqual([
      { art: 'gruppe', name: 'gelaender', positionen: [v2a, verzinkt] },
      { art: 'zusatz', positionen: [a, b] },
    ]);
  });

  it('laesst eine optionale Position ohne blockId ein gewoehnlicher Block bleiben', () => {
    const ohneId = service('x', 50, { optional: true, blockId: null });
    expect(gruppiereFuerAnzeige([ohneId])).toEqual([{ art: 'block', block: ohneId }]);
  });

  it('fasst die Varianten einer Gruppe an der Stelle der ersten zusammen', () => {
    const v2a = service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' });
    const verzinkt = service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' });
    const eintraege = gruppiereFuerAnzeige([v2a, verzinkt]);
    expect(eintraege).toHaveLength(1);
    expect(eintraege[0]).toEqual({ art: 'gruppe', name: 'gelaender', positionen: [v2a, verzinkt] });
  });

  it('zieht eine spaeter folgende Variante zur ersten hoch', () => {
    const v2a = service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' });
    const fest = service('fest', 100);
    const verzinkt = service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' });
    const eintraege = gruppiereFuerAnzeige([v2a, fest, verzinkt]);
    expect(eintraege).toEqual([
      { art: 'gruppe', name: 'gelaender', positionen: [v2a, verzinkt] },
      { art: 'block', block: fest },
    ]);
  });

  it('greift je Ebene – ein Bauabschnitt bleibt ein Block, seine Kinder werden separat gruppiert', () => {
    const a = service('a', 10, { optional: true, alternativGruppe: 'g' });
    const b = service('b', 20, { optional: true, alternativGruppe: 'g' });
    const abschnitt = section('abschnitt', [a, b]);
    expect(gruppiereFuerAnzeige([abschnitt])).toEqual([{ art: 'block', block: abschnitt }]);
    expect(gruppiereFuerAnzeige(abschnitt.children!)).toEqual([
      { art: 'gruppe', name: 'g', positionen: [a, b] },
    ]);
  });

  it('gruppiert nur waehlbare Varianten – ohne optional bleibt es ein Block', () => {
    const fest = service('fest', 10, { alternativGruppe: 'g' });
    expect(gruppiereFuerAnzeige([fest])).toEqual([{ art: 'block', block: fest }]);
  });
});

describe('offeneAlternativGruppen', () => {
  const positionen = [
    service('v2a', 3180, { optional: true, alternativGruppe: 'gelaender' }),
    service('verzinkt', 2240, { optional: true, alternativGruppe: 'gelaender' }),
    service('dach-gross', 6940, { optional: true, alternativGruppe: 'vordach' }),
    service('dach-klein', 5210, { optional: true, alternativGruppe: 'vordach' }),
    service('beschichtung', 1040, { optional: true }),
  ];

  it('nennt alle Gruppen, solange nichts gewaehlt ist', () => {
    expect(offeneAlternativGruppen(positionen, new Set()).map((g) => g.name)).toEqual([
      'gelaender',
      'vordach',
    ]);
  });

  it('nennt nur noch die Gruppe ohne Entscheidung', () => {
    expect(offeneAlternativGruppen(positionen, new Set(['v2a'])).map((g) => g.name)).toEqual([
      'vordach',
    ]);
  });

  it('ist leer, wenn jede Gruppe entschieden ist', () => {
    expect(offeneAlternativGruppen(positionen, new Set(['verzinkt', 'dach-klein']))).toEqual([]);
  });

  it('laesst sich von einer gewaehlten Zusatzposition nicht taeuschen', () => {
    expect(offeneAlternativGruppen(positionen, new Set(['beschichtung'])).map((g) => g.name)).toEqual([
      'gelaender',
      'vordach',
    ]);
  });
});

describe('formatiereProzent', () => {
  it('formatiert ganze Saetze ohne Nachkommastelle', () => {
    expect(formatiereProzent(19)).toBe('19 %');
  });

  it('setzt bei gebrochenen Saetzen das deutsche Komma', () => {
    expect(formatiereProzent(2.5)).toBe('2,5 %');
  });

  it('liefert einen leeren Text, wenn kein Satz vorliegt', () => {
    expect(formatiereProzent(null)).toBe('');
  });
});

describe('formatiereEuro mit Vorzeichen', () => {
  it('weist einen Abzug mit Minus aus', () => {
    expect(formatiereEuro(-375, { mitVorzeichen: true })).toBe('− 375,00 €');
  });

  it('laesst den Zuschlag unveraendert', () => {
    expect(formatiereEuro(1040, { mitVorzeichen: true })).toBe('+ 1.040,00 €');
  });
});

describe('mengenZeile', () => {
  it('nennt Menge, Einheit und Einzelpreis', () => {
    expect(mengenZeile(service('a', 1280, { menge: 4, einheit: 'Stk', einzelpreisNetto: 320 }))).toBe(
      '4 Stk · à 320,00 €',
    );
  });

  it('laesst den Rabatt weg – den traegt die Preisspalte', () => {
    const position = service('a', 1216, { menge: 4, einzelpreisNetto: 320, rabattProzent: 5 });
    expect(mengenZeile(position)).toBe('4 Stk · à 320,00 €');
  });

  it('entfaellt ohne Menge', () => {
    expect(mengenZeile(service('a', 100, { menge: null }))).toBeNull();
  });
});

describe('listenpreisNetto', () => {
  it('rechnet den Preis vor Abzug des Positionsrabatts', () => {
    const position = service('a', 1216, { menge: 4, einzelpreisNetto: 320, rabattProzent: 5 });
    expect(listenpreisNetto(position)).toBe(1280);
  });

  it('rundet kaufmaennisch auf Cent', () => {
    const position = service('a', 0, { menge: 3, einzelpreisNetto: 33.335, rabattProzent: 10 });
    expect(listenpreisNetto(position)).toBe(100.01);
  });

  it('bleibt ohne Rabatt leer – es gibt keinen zweiten Preis zu zeigen', () => {
    expect(listenpreisNetto(service('a', 320, { menge: 1, einzelpreisNetto: 320 }))).toBeNull();
  });

  it('bleibt leer, wenn sich der Listenpreis nicht rekonstruieren laesst', () => {
    expect(listenpreisNetto(service('a', 320, { menge: null, rabattProzent: 5 }))).toBeNull();
  });
});

describe('zwischensummeNetto', () => {
  const positionen = [
    service('fest-1', 1000),
    service('optional-1', 500, { optional: true }),
    section('abschnitt', [service('fest-2', 250), service('optional-2', 90, { optional: true })]),
  ];

  it('summiert nur die fest beauftragten Leistungen', () => {
    expect(zwischensummeNetto(positionen)).toBe(1250);
  });

  it('ist ohne Positionen null', () => {
    expect(zwischensummeNetto([])).toBe(0);
  });
});

describe('globalRabattAnsicht', () => {
  /** 10.000 € Positionen, 3 % Rabatt → das ERP speichert 9.700 € als basisNetto. */
  const positionen = [service('fest-1', 6000), section('abschnitt', [service('fest-2', 4000)])];

  it('weist Zwischensumme und Abzug aus', () => {
    expect(globalRabattAnsicht(9700, positionen, 3)).toEqual({
      zwischensumme: 10000,
      betrag: 300,
      prozent: 3,
    });
  });

  it('nimmt die tatsaechliche Differenz, damit die Spalte aufgeht', () => {
    // Ein Cent Rundungsdifferenz aus der zeilenweisen Rundung des ERP.
    expect(globalRabattAnsicht(9699.99, positionen, 3)?.betrag).toBe(300.01);
  });

  it('entfaellt ohne Rabatt', () => {
    expect(globalRabattAnsicht(10000, positionen, null)).toBeNull();
    expect(globalRabattAnsicht(10000, positionen, 0)).toBeNull();
  });

  it('entfaellt ohne Basisbetrag – ohne ihn gibt es nichts zu vergleichen', () => {
    expect(globalRabattAnsicht(null, positionen, 3)).toBeNull();
  });

  it('entfaellt, wenn die Basis nicht unter der Zwischensumme liegt', () => {
    expect(globalRabattAnsicht(10000, positionen, 3)).toBeNull();
  });

  it('entfaellt, wenn die Differenz nicht zum ausgewiesenen Satz passt', () => {
    // Von Hand gesetzter Nettobetrag: 3 % waeren 300 €, die Differenz ist 1.000 €.
    expect(globalRabattAnsicht(9000, positionen, 3)).toBeNull();
  });

  it('entfaellt ohne feste Leistungen', () => {
    expect(globalRabattAnsicht(9700, [service('optional-1', 500, { optional: true })], 3)).toBeNull();
  });
});
