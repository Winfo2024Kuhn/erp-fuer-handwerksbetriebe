/**
 * Positionen eines Geschäftsdokuments, wie sie das ERP über
 * `/api/internal/freigabe/{uuid}` ausliefert (`FreigabePositionDto`).
 *
 * Zwei Arten von Wahlmöglichkeiten:
 * - `optional` ohne `alternativGruppe` → zusätzlich buchbar, Mehrfachauswahl.
 * - `optional` mit `alternativGruppe`  → entweder/oder, genau eine je Gruppe.
 */
export type FreigabePositionTyp =
  | 'SERVICE'
  | 'SECTION_HEADER'
  | 'TEXT'
  | 'SUBTOTAL'
  | 'SEPARATOR'
  | 'CLOSURE';

export interface FreigabePosition {
  /** Stabile ID – geht bei der Annahme als `ausgewaehlteAlternativen` zurück. */
  blockId: string | null;
  typ: FreigabePositionTyp;
  pos: string | null;
  bezeichnung: string | null;
  beschreibungHtml: string | null;
  menge: number | null;
  einheit: string | null;
  einzelpreisNetto: number | null;
  rabattProzent: number | null;
  gesamtpreisNetto: number | null;
  /** true = der Kunde entscheidet über diese Position. */
  optional: boolean;
  /** Gesetzt, wenn die Position Teil einer Entweder-Oder-Gruppe ist. */
  alternativGruppe?: string | null;
  sectionLabel: string | null;
  children?: FreigabePosition[] | null;
}

export interface AlternativGruppe {
  name: string;
  positionen: FreigabePosition[];
}

/**
 * Alle vom Kunden wählbaren Positionen – Top-Level plus eine Ebene
 * SECTION_HEADER-Kinder. Dieselbe Traversierung wie serverseitig in
 * `AusgangsGeschaeftsDokumentService.sammleOptionaleAlternativIds`.
 */
export function auswaehlbarePositionen(positionen: FreigabePosition[]): FreigabePosition[] {
  const result: FreigabePosition[] = [];
  const sammle = (block: FreigabePosition) => {
    if (block.typ === 'SERVICE' && block.optional && block.blockId) {
      result.push(block);
    }
    if (block.typ === 'SECTION_HEADER') {
      block.children?.forEach(sammle);
    }
  };
  positionen.forEach(sammle);
  return result;
}

/** Entweder-Oder-Gruppen in der Reihenfolge ihres ersten Auftretens. */
export function alternativGruppen(positionen: FreigabePosition[]): AlternativGruppe[] {
  const gruppen = new Map<string, AlternativGruppe>();
  for (const position of auswaehlbarePositionen(positionen)) {
    const name = position.alternativGruppe;
    if (!name) continue;
    const gruppe = gruppen.get(name) ?? { name, positionen: [] };
    gruppe.positionen.push(position);
    gruppen.set(name, gruppe);
  }
  return [...gruppen.values()];
}

/**
 * Nettobetrag aus Basis plus gewählten Positionen. Spiegelt die serverseitige
 * Rechnung (`basisNetto` + Summe der gewählten Alternativen); verbindlich bleibt
 * der Wert, den das ERP bei der Annahme selbst ermittelt.
 */
export function berechneNetto(
  basisNetto: number | null,
  positionen: FreigabePosition[],
  auswahl: ReadonlySet<string>,
): number {
  const waehlbar = auswaehlbarePositionen(positionen);
  const summe = waehlbar
    .filter((p) => p.blockId && auswahl.has(p.blockId))
    .reduce((acc, p) => acc + (p.gesamtpreisNetto ?? 0), 0);
  return rundeAufCent((basisNetto ?? 0) + summe);
}

/** Bruttobetrag zum Nettobetrag. Ohne MwSt-Satz bleibt der Nettobetrag stehen. */
export function berechneBrutto(netto: number, mwstProzent: number | null): number {
  if (mwstProzent == null) return rundeAufCent(netto);
  return rundeAufCent(netto * (1 + mwstProzent / 100));
}

/**
 * Kaufmännisch auf Cent runden. Das EPSILON gleicht aus, dass Werte wie 1.005
 * binär minimal unter dem Halbwert liegen und sonst abgerundet würden.
 */
function rundeAufCent(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

/**
 * Betrag als deutscher Euro-Text. Ohne Betrag bleibt die Stelle leer – Blöcke ohne
 * Preis (Texte, Überschriften) sollen keine „0,00 €“ zeigen.
 *
 * `mitVorzeichen` ist für die Zeilen der Summenaufstellung gedacht, die einen
 * Zu- oder Abschlag ausweisen: Das Zeichen steht abgesetzt vor dem Betrag
 * (`+ 1.040,00 €`, `− 375,00 €`), damit Zuschlag und Abzug in der Spalte
 * gleich weit einrücken. Ohne die Option bleibt es bei der Schreibweise, die
 * `Intl` liefert.
 */
export function formatiereEuro(
  betrag: number | null | undefined,
  optionen: { mitVorzeichen?: boolean } = {},
): string {
  if (betrag == null) return '';
  if (optionen.mitVorzeichen) {
    return `${betrag < 0 ? '−' : '+'} ${EURO.format(Math.abs(betrag))}`;
  }
  return EURO.format(betrag);
}

const PROZENT = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

/**
 * Prozentsatz als deutscher Text („19 %“, „2,5 %“).
 *
 * Das ERP liefert die Sätze als JSON-Zahl. Direkt interpoliert stünde daraus
 * `2.5 %` auf einer sonst durchgehend deutsch formatierten Seite – der Punkt
 * liest sich hier als Tausendertrenner und damit falsch herum.
 */
export function formatiereProzent(wert: number | null | undefined): string {
  if (wert == null) return '';
  return `${PROZENT.format(wert)} %`;
}

const MENGE = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });

/**
 * Mengenzeile unter dem Positionstext: „4 Stk · à 320,00 €“. `null`, wenn die
 * Position keine Menge führt – dann gäbe es nichts aufzuschlüsseln.
 *
 * Der Rabatt steht bewusst nicht hier: Ihn trägt die Preisspalte als Abzeichen
 * neben dem durchgestrichenen Listenpreis, und zweimal dieselbe Angabe in einer
 * Zeile liest sich wie zwei verschiedene Nachlässe.
 */
export function mengenZeile(position: FreigabePosition): string | null {
  if (position.menge == null) return null;
  const menge = MENGE.format(position.menge);
  const teile = [`${menge}${position.einheit ? ` ${position.einheit}` : ''}`];
  const einzel = formatiereEuro(position.einzelpreisNetto);
  if (einzel) teile.push(`à ${einzel}`);
  return teile.join(' · ');
}

/**
 * Zeilensumme vor dem Positionsrabatt – der Preis, der durchgestrichen über dem
 * berechneten steht. `null`, wenn die Position keinen Rabatt trägt oder sich der
 * Listenpreis nicht rekonstruieren lässt; dann bleibt es bei der einen Zahl.
 *
 * Bewusst neu gerechnet statt aus `gesamtpreisNetto` zurückgerechnet: Das ERP
 * rundet `menge × einzelpreis × (1 − rabatt)` erst am Ende auf Cent, ein
 * Zurückrechnen aus dem gerundeten Wert träfe den Listenpreis nicht sicher.
 */
export function listenpreisNetto(position: FreigabePosition): number | null {
  const { menge, einzelpreisNetto, rabattProzent } = position;
  if (!rabattProzent || rabattProzent <= 0) return null;
  if (menge == null || einzelpreisNetto == null) return null;
  return rundeAufCent(menge * einzelpreisNetto);
}

/**
 * Die fest beauftragten Leistungen – Top-Level plus eine Ebene
 * SECTION_HEADER-Kinder. Das Gegenstück zu `auswaehlbarePositionen` und
 * dieselbe Traversierung, die im ERP `calculateNetto` für den gespeicherten
 * `betragNetto` läuft.
 */
export function festeLeistungen(positionen: FreigabePosition[]): FreigabePosition[] {
  const result: FreigabePosition[] = [];
  const sammle = (block: FreigabePosition) => {
    if (block.typ === 'SERVICE' && !block.optional) {
      result.push(block);
    }
    if (block.typ === 'SECTION_HEADER') {
      block.children?.forEach(sammle);
    }
  };
  positionen.forEach(sammle);
  return result;
}

/**
 * Summe der fest beauftragten Leistungen – also genau das, was der Kunde
 * zusammenzählt, wenn er die Preise der Positionsliste addiert.
 */
export function zwischensummeNetto(positionen: FreigabePosition[]): number {
  const summe = festeLeistungen(positionen).reduce((acc, p) => acc + (p.gesamtpreisNetto ?? 0), 0);
  return rundeAufCent(summe);
}

/** Die Rabattzeile der Summenaufstellung. */
export interface GlobalRabattAnsicht {
  /** Positionssumme vor dem Pauschalrabatt. */
  zwischensumme: number;
  /** Abzug in Euro, als positive Zahl. */
  betrag: number;
  /** Prozentsatz, wie ihn das ERP ausweist. */
  prozent: number;
}

/**
 * Toleranz zwischen abgeleitetem und erwartetem Rabattbetrag.
 *
 * Das ERP rundet jede Zeilensumme einzeln auf Cent (`zeilenSummeNetto`), den
 * Pauschalrabatt aber auf die ungerundete Gesamtsumme (`calculateNetto`). Die
 * beiden Wege dürfen deshalb je Position um einen halben Cent auseinanderlaufen;
 * ein Cent je Position deckt das mit Reserve ab.
 */
const RABATT_TOLERANZ_JE_ZEILE = 0.01;

/**
 * Was in der Summenaufstellung als Dokument-Pauschalrabatt auszuweisen ist –
 * `null`, wenn keiner gewährt wurde oder die Zahlen nicht zusammenpassen.
 *
 * `basisNetto` ist der verbindliche Betrag des ERP und bereits rabattiert, die
 * Positionen darüber stehen zum vollen Preis. Ohne diese Zeile sähe der Kunde
 * eine unerklärte Differenz zwischen dem, was er zusammenzählt, und dem, was
 * unten steht.
 *
 * Der Abzug ist deshalb die tatsächliche Differenz und nicht der auf die
 * Zwischensumme gerechnete Prozentsatz: So geht die Spalte, die der Kunde
 * nachrechnen kann, in jedem Fall auf. Der Prozentsatz bleibt die Beschriftung.
 *
 * Passt die Differenz nicht zum ausgewiesenen Satz – etwa weil bei einem
 * Bestandsdokument ein Nettobetrag von Hand gesetzt wurde –, entfällt die Zeile.
 * Ein falscher Rabattbetrag wäre schlimmer als gar keine Aufschlüsselung; der
 * Gesamtbetrag stimmt in beiden Fällen.
 */
export function globalRabattAnsicht(
  basisNetto: number | null,
  positionen: FreigabePosition[],
  prozent: number | null | undefined,
): GlobalRabattAnsicht | null {
  if (prozent == null || prozent <= 0 || basisNetto == null) return null;

  const zeilen = festeLeistungen(positionen);
  if (zeilen.length === 0) return null;

  const zwischensumme = zwischensummeNetto(positionen);
  const betrag = rundeAufCent(zwischensumme - basisNetto);
  if (betrag <= 0) return null;

  const erwartet = rundeAufCent((zwischensumme * prozent) / 100);
  if (Math.abs(betrag - erwartet) > RABATT_TOLERANZ_JE_ZEILE * zeilen.length) return null;

  return { zwischensumme, betrag, prozent };
}

/**
 * Ein Eintrag der Anzeige. Die beiden Wahlarten bekommen jeweils einen eigenen
 * Container, damit für den Kunden sichtbar getrennt ist, wo er sich entscheiden
 * muss (`gruppe`) und wo er frei zubuchen kann (`zusatz`).
 */
export type AnzeigeEintrag =
  | { art: 'block'; block: FreigabePosition }
  | { art: 'gruppe'; name: string; positionen: FreigabePosition[] }
  | { art: 'zusatz'; positionen: FreigabePosition[] };

/**
 * Bereitet eine Blockebene für die Anzeige auf: Varianten derselben Alternativgruppe
 * rücken zu einem Eintrag an der Stelle der ersten Variante zusammen, direkt
 * aufeinanderfolgende Zusatzpositionen zu einem gemeinsamen Kasten – so steht deren
 * Erklärung einmal statt an jeder Zeile. Alles andere bleibt in seiner Reihenfolge
 * stehen. Bauabschnitte werden nicht aufgelöst – für deren `children` ruft die
 * Anzeige die Funktion erneut auf.
 */
export function gruppiereFuerAnzeige(positionen: FreigabePosition[]): AnzeigeEintrag[] {
  const eintraege: AnzeigeEintrag[] = [];
  const gruppenIndex = new Map<string, { art: 'gruppe'; name: string; positionen: FreigabePosition[] }>();
  /** Der zuletzt geöffnete Zusatzkasten – nur solange nichts anderes dazwischenkommt. */
  let offenerZusatz: { art: 'zusatz'; positionen: FreigabePosition[] } | null = null;

  for (const block of positionen) {
    const waehlbar = block.typ === 'SERVICE' && block.optional && !!block.blockId;
    const gruppe = waehlbar ? block.alternativGruppe : null;

    if (waehlbar && !gruppe) {
      if (offenerZusatz) {
        offenerZusatz.positionen.push(block);
      } else {
        offenerZusatz = { art: 'zusatz', positionen: [block] };
        eintraege.push(offenerZusatz);
      }
      continue;
    }

    if (gruppe) {
      const vorhanden = gruppenIndex.get(gruppe);
      if (vorhanden) {
        // Die Variante rückt zur ersten ihrer Gruppe hoch – an dieser Stelle
        // entsteht nichts Sichtbares, der laufende Zusatzkasten bleibt offen.
        vorhanden.positionen.push(block);
        continue;
      }
      const neu = { art: 'gruppe' as const, name: gruppe, positionen: [block] };
      gruppenIndex.set(gruppe, neu);
      eintraege.push(neu);
      offenerZusatz = null;
      continue;
    }

    eintraege.push({ art: 'block', block });
    offenerZusatz = null;
  }

  return eintraege;
}

/** Alternativgruppen, in denen noch keine Variante gewählt wurde. */
export function offeneAlternativGruppen(
  positionen: FreigabePosition[],
  auswahl: ReadonlySet<string>,
): AlternativGruppe[] {
  return alternativGruppen(positionen).filter(
    (gruppe) => !gruppe.positionen.some((p) => p.blockId && auswahl.has(p.blockId)),
  );
}
