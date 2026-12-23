/** Bereitet die Daten einer Freigabe für die Seite auf. Reine Logik ohne Netz und DOM. */
import type { FreigabeDto } from './freigabe-laden';
import {
  alternativGruppen,
  auswaehlbarePositionen,
  berechneBrutto,
  berechneNetto,
  formatiereEuro,
  globalRabattAnsicht,
  type FreigabePosition,
} from './freigabe-positionen';
import { hatSichtbarenText, sanitizeBeschreibungHtml } from './sanitize-html';

/**
 * „2026-10-01T09:05:00“ → „01.10.2026“, mit `zeit` „01.10.2026, 09:05“. Das ERP schickt deutsche
 * Ortszeit ohne Zeitzone. Über `new Date` würde ein Server in UTC sie verschieben.
 */
export function formatiereZeitpunkt(iso: string | null | undefined, zeit = false): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso ?? '');
  if (!m) return null;
  const datum = `${m[3]}.${m[2]}.${m[1]}`;
  return zeit && m[4] ? `${datum}, ${m[4]}:${m[5]}` : datum;
}

/** Art und Nummer genau so, wie das ERP sie im Bestätigungssatz sucht („Angebot AN-2026-0815“). */
export function dokumentLabel(dto: Pick<FreigabeDto, 'dokumentArt' | 'dokumentNummer'>): string {
  return [dto.dokumentArt, dto.dokumentNummer].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() || 'Angebot';
}

/** Kleinunternehmer nach § 19 UStG: kein Satz oder 0 % heißt keine Steuerzeile, sondern der Hinweis. */
export const weistSteuerAus = (mwstProzent: number | null | undefined): mwstProzent is number =>
  typeof mwstProzent === 'number' && mwstProzent > 0;

export const PARAGRAF_19 = 'Keine Umsatzsteuer, Kleinunternehmer nach § 19 UStG.';

/** Erster Text, von dem nach dem Bereinigen noch etwas zu lesen ist. */
export function ersterText(...werte: (string | null | undefined)[]): string | null {
  for (const wert of werte) {
    const html = sanitizeBeschreibungHtml(wert);
    if (hatSichtbarenText(html)) return html;
  }
  return null;
}

/** Nur was der Browser zum Rechnen braucht. Interne Kurztexte aus dem ERP bleiben auf dem Server. */
export interface RechenDaten {
  positionen: FreigabePosition[];
  basisNetto: number | null;
  mwstProzent: number | null;
}

export function rechenDaten(dto: FreigabeDto): RechenDaten {
  const positionen = auswaehlbarePositionen(dto.positionen ?? []).map(
    ({ blockId, typ, optional, alternativGruppe, gesamtpreisNetto }) =>
      ({ blockId, typ, optional, alternativGruppe, gesamtpreisNetto }) as FreigabePosition,
  );
  return { positionen, basisNetto: dto.basisNetto ?? null, mwstProzent: dto.mwstProzent ?? null };
}

/** JSON für ein `<script type="application/json">`. `<` maskiert, damit kein Text das Skript beendet. */
export const alsDatenskript = (daten: unknown): string => JSON.stringify(daten).replace(/</g, '\\u003c');

export function wahlHinweis(positionen: FreigabePosition[]): string | null {
  const wahl = auswaehlbarePositionen(positionen);
  if (wahl.length === 0) return null;
  const varianten = alternativGruppen(positionen).length > 0;
  const zusatz = wahl.some((p) => !p.alternativGruppe);
  if (varianten && zusatz) {
    return 'Bei Varianten entscheiden Sie sich für genau eine. Zusätzliche Leistungen wählen Sie nur, wenn Sie möchten. Der Gesamtbetrag rechnet mit.';
  }
  return varianten
    ? 'Bitte entscheiden Sie sich bei den Varianten für genau eine. Der Gesamtbetrag rechnet mit.'
    : 'Zusätzliche Leistungen wählen Sie nur, wenn Sie möchten. Der Gesamtbetrag rechnet mit.';
}

export function baueAnsicht(dto: FreigabeDto) {
  const positionen = dto.positionen ?? [];
  const mitPositionen = positionen.length > 0;
  const basisNetto = dto.basisNetto ?? null;
  const mwstProzent = dto.mwstProzent ?? null;
  // Startzustand ohne Auswahl. Bei offenen Varianten ist das noch nicht der Endbetrag.
  const netto = berechneNetto(basisNetto, positionen, new Set());
  const brutto = berechneBrutto(netto, mwstProzent);

  return {
    label: dokumentLabel(dto),
    kunde: dto.kundeName?.trim() || null,
    projekt: dto.bauvorhaben?.trim() || null,
    gueltigBis: formatiereZeitpunkt(dto.ablaufDatum),
    angenommenAm: formatiereZeitpunkt(dto.akzeptiertAm, true),
    positionen,
    mitPositionen,
    vortext: ersterText(dto.vortextHtml, dto.vorTextHtml, dto.vortext, dto.vorText),
    nachtext: ersterText(
      dto.nachtextHtml,
      dto.nachTextHtml,
      dto.schlusstextHtml,
      dto.nachtext,
      dto.nachText,
      dto.schlusstext,
    ),
    wahlHinweis: wahlHinweis(positionen),
    variantenOffen: alternativGruppen(positionen).length > 0,
    mitWahl: auswaehlbarePositionen(positionen).length > 0,
    betrag: mitPositionen ? formatiereEuro(brutto) : formatiereEuro(dto.dokumentBetrag) || null,
    summe: {
      basisNetto: basisNetto ?? 0,
      netto,
      steuer: brutto - netto,
      brutto,
      mwstProzent,
      rabatt: globalRabattAnsicht(basisNetto, positionen, dto.globalRabattProzent),
    },
  };
}

export type FreigabeAnsicht = ReturnType<typeof baueAnsicht>;
