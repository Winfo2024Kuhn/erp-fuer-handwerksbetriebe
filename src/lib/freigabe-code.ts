/**
 * E-Mail-Bestätigungscode der Angebotsfreigabe – reine Logik ohne DOM.
 *
 * Bevor das ERP eine Freigabe annimmt, muss der Kunde einen Einmal-Code
 * eingeben, der an die E-Mail-Adresse des Angebots geht. Die Seite
 * fordert ihn über `/api/freigabe/<uuid>/code`
 * an und schickt ihn mit der Annahme an `/api/freigabe/<uuid>/akzeptieren`.
 * Hier liegt alles, was sich ohne Browser prüfen lässt: Code säubern und
 * prüfen, Countdown-Text und die Auswertung der beiden Antworten.
 */

/** Der Code hat genau so viele Ziffern. */
export const CODE_LAENGE = 6;

/** Sperre für „Neuen Code anfordern“, wenn die Antwort keine Zahl mitgibt. */
export const STANDARD_SPERRE_SEKUNDEN = 30;

/** Format falsch oder Code fehlt – gleichlautend in Browser und Proxy-Route. */
export const CODE_FORMAT_MELDUNG = 'Bitte geben Sie den 6-stelligen Code aus der E-Mail ein.';

export const RESEND_LABEL = 'Neuen Code anfordern';

export const NEUER_CODE_HINWEIS = 'Neuer Code wurde verschickt.';

/** Nach zu vielen Fehleingaben insgesamt nimmt das ERP online nichts mehr an. */
export const ONLINE_GESPERRT_MELDUNG =
  'Die Online-Freigabe ist nach zu vielen Fehleingaben gesperrt. Bitte rufen Sie mich an, dann klären wir die Freigabe am Telefon.';

/**
 * Entfernt alles außer Ziffern. Kunden tippen den Code oft so ab, wie er in
 * der E-Mail gegliedert ist („123 456“, „123-456“), oder fügen ihn mit
 * Leerzeichen ein.
 */
export function saeubereCode(roh: unknown): string {
  if (typeof roh === 'number' && Number.isFinite(roh)) roh = String(roh);
  if (typeof roh !== 'string') return '';
  return roh.replace(/\D+/g, '');
}

/** Genau sechs Ziffern – nach dem Säubern. */
export function istCodeGueltig(code: string): boolean {
  return new RegExp(`^\\d{${CODE_LAENGE}}$`).test(code);
}

/** Beschriftung des Knopfs, solange die Sperre läuft und danach. */
export function resendLabel(restSekunden: number): string {
  const s = Math.ceil(restSekunden);
  return s > 0 ? `${RESEND_LABEL} (in ${s} s)` : RESEND_LABEL;
}

/**
 * Sekunden aus der Antwort. Unbrauchbare Werte (fehlend, negativ, kein Zahl)
 * fallen auf `ersatz` zurück, übergroße werden auf eine Stunde begrenzt – das
 * Stundenlimit des ERP ist die längste denkbare Sperre.
 */
export function sperreSekunden(wert: unknown, ersatz: number = STANDARD_SPERRE_SEKUNDEN): number {
  const zahl = typeof wert === 'string' && wert.trim() !== '' ? Number(wert) : wert;
  if (typeof zahl !== 'number' || !Number.isFinite(zahl) || zahl < 0) return ersatz;
  return Math.min(Math.ceil(zahl), 3600);
}

const maskierteAdresse = (wert: unknown): string | null =>
  typeof wert === 'string' && wert.trim() ? wert.trim() : null;

const meldungAus = (data: unknown): string => {
  const m = (data as { message?: unknown } | null)?.message;
  return typeof m === 'string' ? m.trim() : '';
};

/* ---------------------------------------------------------------------------
 * Antwort auf „Code anfordern“
 * ------------------------------------------------------------------------- */

export type CodeAnforderung =
  | {
      ok: true;
      /** Vom Server maskiert, z. B. „m•••@example.com“ – `null`, wenn keine kam. */
      emailMaskiert: string | null;
      gueltigBis: string | null;
      sperreSekunden: number;
    }
  | {
      ok: false;
      status: number;
      meldung: string;
      /** Nur bei 429: Sekunden bis zur nächsten Anforderung. */
      sperreSekunden: number | null;
      /** 429 vom ERP: Ein früher verschickter Code gilt noch, das Fenster darf aufgehen. */
      fruehererCodeGilt: boolean;
      /**
       * Erneut anfordern hilft nicht (Link unbekannt, keine E-Mail-Adresse,
       * Freigabe nicht mehr offen, online gesperrt) – der Kunde muss anrufen
       * oder neu laden.
       */
      endgueltig: boolean;
      /** 423: Die Online-Freigabe ist gesperrt – nur noch der Anruf hilft. */
      onlineGesperrt: boolean;
    };

const ANFORDERUNG_FALLBACK: Record<number, string> = {
  404: 'Dieser Freigabe-Link ist nicht bekannt. Bitte rufen Sie mich an.',
  409: 'Für dieses Angebot ist keine E-Mail-Adresse hinterlegt. Bitte rufen Sie mich an.',
  410: 'Diese Freigabe ist nicht mehr offen. Bitte laden Sie die Seite neu oder rufen Sie mich an.',
  423: ONLINE_GESPERRT_MELDUNG,
  429: 'Bitte warten Sie einen Moment, bevor Sie einen neuen Code anfordern.',
};

export const ANFORDERUNG_FALLBACK_ALLGEMEIN =
  'Der Code konnte gerade nicht verschickt werden. Bitte versuchen Sie es gleich noch einmal oder rufen Sie mich an.';

/** Wertet die Antwort von `POST /api/freigabe/<uuid>/code` aus. */
export function werteCodeAnforderungAus(status: number, data: unknown): CodeAnforderung {
  const body = (data ?? null) as {
    success?: unknown;
    emailMaskiert?: unknown;
    gueltigBis?: unknown;
    erneutAnfordernInSekunden?: unknown;
  } | null;

  if (status >= 200 && status < 300 && body?.success !== false) {
    return {
      ok: true,
      emailMaskiert: maskierteAdresse(body?.emailMaskiert),
      gueltigBis: typeof body?.gueltigBis === 'string' ? body.gueltigBis : null,
      sperreSekunden: sperreSekunden(body?.erneutAnfordernInSekunden),
    };
  }

  // Die Bremse der Website selbst antwortet auch mit 429, sagt aber nichts über einen Code.
  const vomErp = status === 429 && body?.erneutAnfordernInSekunden != null;

  return {
    ok: false,
    status,
    fruehererCodeGilt: vomErp,
    meldung: meldungAus(data) || ANFORDERUNG_FALLBACK[status] || ANFORDERUNG_FALLBACK_ALLGEMEIN,
    sperreSekunden: status === 429 ? sperreSekunden(body?.erneutAnfordernInSekunden) : null,
    endgueltig: status === 404 || status === 409 || status === 410 || status === 423,
    onlineGesperrt: status === 423,
  };
}

/* ---------------------------------------------------------------------------
 * Antwort auf „Bestätigen“ (Annahme mit Code)
 * ------------------------------------------------------------------------- */

/**
 * - `FALSCH`: Ziffern stimmen nicht, weitere Versuche mit diesem Code möglich.
 * - `NEUER_CODE_VERSCHICKT`: zu oft falsch – das ERP hat schon selbst einen neuen geschickt.
 * - `GESPERRT`: zu oft falsch, automatischer Versand ging gerade nicht – selbst neu anfordern.
 * - `ABGELAUFEN`, `NICHT_ANGEFORDERT`: nur ein neuer Code hilft.
 * - `FORMAT`: kommt aus der Proxy-Route, nicht vom ERP.
 * `ONLINE_GESPERRT` ist kein Code-Fehler im engeren Sinn und wird eigens behandelt.
 */
export type CodeFehlerArt =
  | 'FALSCH'
  | 'NEUER_CODE_VERSCHICKT'
  | 'GESPERRT'
  | 'ABGELAUFEN'
  | 'NICHT_ANGEFORDERT'
  | 'FORMAT';

const CODE_FEHLER_ARTEN: readonly CodeFehlerArt[] = [
  'FALSCH',
  'NEUER_CODE_VERSCHICKT',
  'GESPERRT',
  'ABGELAUFEN',
  'NICHT_ANGEFORDERT',
  'FORMAT',
];

export type AnnahmeMitCodeErgebnis =
  | { art: 'ok' }
  /** Der Code war es – das Fenster bleibt offen, die Meldung steht im Fenster. */
  | {
      art: 'code';
      codeFehler: CodeFehlerArt;
      meldung: string;
      /** Der Kunde muss selbst einen neuen anfordern (ABGELAUFEN, GESPERRT, NICHT_ANGEFORDERT). */
      neuerCodeNoetig: boolean;
      /** Das ERP hat bereits einen neuen Code geschickt – Hinweis statt Fehler. */
      neuerCodeVerschickt: boolean;
      /** Neue maskierte Adresse, falls mitgeschickt. */
      emailMaskiert: string | null;
      /**
       * Countdown für „Neuen Code anfordern“ neu setzen: Sekunden, `0` = Knopf
       * sofort frei, `null` = laufenden Countdown unverändert lassen.
       */
      sperreSekunden: number | null;
    }
  /** Zu viele Fehleingaben insgesamt – online geht nichts mehr, nur der Anruf. */
  | { art: 'online-gesperrt'; meldung: string }
  /** Alles andere (Formular, Link, Server) – gehört unter den Freigabe-Knopf. */
  | { art: 'formular'; meldung: string };

const CODE_FEHLER_FALLBACK: Record<CodeFehlerArt, string> = {
  FALSCH: 'Der Code stimmt nicht. Bitte prüfen Sie die Ziffern.',
  NEUER_CODE_VERSCHICKT:
    'Der Code wurde zu oft falsch eingegeben. Sie haben einen neuen Code per E-Mail bekommen.',
  ABGELAUFEN: 'Der Code ist abgelaufen. Bitte fordern Sie einen neuen Code an.',
  GESPERRT: 'Der Code wurde zu oft falsch eingegeben. Bitte fordern Sie einen neuen Code an.',
  NICHT_ANGEFORDERT: 'Für diese Freigabe liegt kein gültiger Code vor. Bitte fordern Sie einen neuen Code an.',
  FORMAT: CODE_FORMAT_MELDUNG,
};

export const ANNAHME_FALLBACK =
  'Die Freigabe ist nicht angekommen. Bitte versuchen Sie es noch einmal oder rufen Sie mich an.';

/** Eigene Texte je Status. ERP-Texte kommen nur bei 400 und 422 bis zum Browser. */
const ANNAHME_FALLBACK_JE_STATUS: Record<number, string> = {
  404: 'Dieser Freigabe-Link ist nicht bekannt. Bitte rufen Sie mich an.',
  410: 'Diese Freigabe ist nicht mehr offen. Bitte laden Sie die Seite neu.',
  429: 'Das waren zu viele Versuche in kurzer Zeit. Bitte warten Sie ein paar Minuten.',
  504: 'Es kam keine Antwort. Bitte laden Sie die Seite neu, dort sehen Sie, ob der Auftrag angekommen ist.',
};

/** „Noch 2 Versuche.“ / „Noch 1 Versuch.“ – `null` ohne verwertbare Zahl. */
export function versucheHinweis(verbleibend: unknown): string | null {
  if (typeof verbleibend !== 'number' || !Number.isFinite(verbleibend) || verbleibend < 0) return null;
  const n = Math.floor(verbleibend);
  return `Noch ${n} ${n === 1 ? 'Versuch' : 'Versuche'}.`;
}

/** Wertet die Antwort von `POST /api/freigabe/<uuid>/akzeptieren` aus. */
export function werteAnnahmeMitCodeAus(
  ok: boolean,
  status: number,
  data: unknown,
): AnnahmeMitCodeErgebnis {
  const body = (data ?? null) as {
    success?: unknown;
    codeFehler?: unknown;
    verbleibendeVersuche?: unknown;
    erneutAnfordernInSekunden?: unknown;
    emailMaskiert?: unknown;
  } | null;

  if (ok && body?.success !== false) return { art: 'ok' };

  const meldung = meldungAus(data);

  if (body?.codeFehler === 'ONLINE_GESPERRT') {
    return { art: 'online-gesperrt', meldung: meldung || ONLINE_GESPERRT_MELDUNG };
  }

  // 422 ohne verwertbare Art ist trotzdem ein Code-Problem – das ERP nutzt 422
  // nur für die Code-Prüfung.
  const codeFehler =
    CODE_FEHLER_ARTEN.find((a) => a === body?.codeFehler) ?? (status === 422 ? 'FALSCH' : null);

  if (codeFehler) {
    let text = meldung || CODE_FEHLER_FALLBACK[codeFehler];
    if (codeFehler === 'FALSCH') {
      const hinweis = versucheHinweis(body?.verbleibendeVersuche);
      // Nennt der Server die Versuche schon selbst, nicht doppelt anhängen.
      if (hinweis && !/versuch/i.test(text)) text = `${text} ${hinweis}`;
    }

    const sekunden = body?.erneutAnfordernInSekunden;
    let sperre: number | null = null;
    if (codeFehler === 'NEUER_CODE_VERSCHICKT') sperre = sperreSekunden(sekunden);
    // Ohne Zahl ist sofort ein neuer Code möglich.
    else if (codeFehler === 'GESPERRT') sperre = sperreSekunden(sekunden, 0);

    return {
      art: 'code',
      codeFehler,
      meldung: text,
      neuerCodeNoetig:
        codeFehler === 'ABGELAUFEN' || codeFehler === 'GESPERRT' || codeFehler === 'NICHT_ANGEFORDERT',
      neuerCodeVerschickt: codeFehler === 'NEUER_CODE_VERSCHICKT',
      emailMaskiert: maskierteAdresse(body?.emailMaskiert),
      sperreSekunden: sperre,
    };
  }

  return { art: 'formular', meldung: meldung || ANNAHME_FALLBACK_JE_STATUS[status] || ANNAHME_FALLBACK };
}
