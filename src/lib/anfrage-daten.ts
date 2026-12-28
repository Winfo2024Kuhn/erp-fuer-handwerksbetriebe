/**
 * Felder des Anfrageformulars: eine Quelle für Seite, Browser-Prüfung und API-Route.
 * Zusammengebaut wird die Form, die das ERP unter `POST /api/internal/anfrage` erwartet
 * (`AnfrageFunnelRequestDto`, beschrieben in docs/ANFRAGE_FUNNEL_SETUP.md des ERP).
 */
export const ANLIEGEN = {
  demo: 'Demo-Zugang',
  einrichtung: 'Einrichtung',
  betreuung: 'Betreuung',
  anpassung: 'Anpassung',
  beratung: 'Beratung',
  sonstiges: 'Sonstiges',
} as const;

export const MITARBEITER = {
  '1': 'Nur ich',
  '2-5': '2 bis 5',
  '6-15': '6 bis 15',
  '16+': 'Mehr als 15',
} as const;

/** Wie die Zahl in Betreff und Notiz des ERP steht. */
const MITARBEITER_LANG: Record<keyof typeof MITARBEITER, string> = {
  '1': 'Einzelbetrieb',
  '2-5': '2 bis 5 Mitarbeiter',
  '6-15': '6 bis 15 Mitarbeiter',
  '16+': 'mehr als 15 Mitarbeiter',
};

/** Höchstlängen. Kopfzeilen und Nachricht zusammen bleiben sicher unter den 5000 Zeichen des ERP. */
export const LAENGE = {
  gewerk: 100,
  programm: 200,
  nachricht: 4000,
  firma: 200,
  vorname: 100,
  nachname: 100,
  email: 255,
  telefon: 50,
  strasse: 150,
  ort: 100,
} as const;

export const ERP_NACHRICHT_MAX = 5000;

/** Feldnamen in der Reihenfolge, in der das Formular sie zeigt. */
export const FELDER = [
  'anliegen',
  'gewerk',
  'mitarbeiter',
  'programm',
  'nachricht',
  'firma',
  'vorname',
  'nachname',
  'email',
  'telefon',
  'strasse',
  'plz',
  'ort',
  'datenschutz',
] as const;

export type Feldname = (typeof FELDER)[number];
export type AnfrageEingabe = Record<Feldname, string>;
export type Feldfehler = Partial<Record<Feldname, string>>;

const FEHLT: Partial<Record<Feldname, string>> = {
  anliegen: 'Bitte wählen Sie aus, worum es geht.',
  gewerk: 'Bitte geben Sie Ihr Gewerk an.',
  mitarbeiter: 'Bitte wählen Sie aus, wie viele Sie sind.',
  vorname: 'Bitte geben Sie Ihren Vornamen an.',
  nachname: 'Bitte geben Sie Ihren Nachnamen an.',
  firma: 'Bitte geben Sie den Namen Ihrer Firma an.',
  email: 'Bitte geben Sie Ihre E-Mail-Adresse an.',
  datenschutz: 'Bitte bestätigen Sie die Datenschutzerklärung.',
};

const NACHRICHT_FEHLT = 'Bitte schreiben Sie kurz, worum es geht.';
const PLZ_UNGUELTIG = 'Bitte prüfen Sie die Postleitzahl, sie hat 4 oder 5 Ziffern.';
const ORT_FEHLT = 'Bitte ergänzen Sie den Ort zur Postleitzahl.';

/** „Sonstiges“ sagt für sich nichts aus, dann ist die Nachricht Pflicht. Sonst ist sie freiwillig. */
export const brauchtNachricht = (anliegen: string): boolean => anliegenListe(anliegen).includes('sonstiges');

export const EMAIL_UNGUELTIG = 'Bitte prüfen Sie die E-Mail-Adresse, z. B. name@firma.de.';
export const EMAIL_DOMAIN_FEHLER = 'An diese E-Mail-Adresse lässt sich nichts schicken. Bitte prüfen Sie die Schreibweise.';

const einzeilig = (wert: string) => wert.replace(/[\p{Cc}\s]+/gu, ' ').trim();
const mehrzeilig = (wert: string) =>
  wert
    .replace(/\r\n?/g, '\n')
    .replace(/[^\P{Cc}\n\t]/gu, '')
    .trim();

/** Mehrere Anliegen stehen in der Eingabe mit Komma getrennt, z. B. „einrichtung,betreuung“. */
const anliegenListe = (wert: string): string[] => [...new Set(wert.split(',').filter(Boolean))];

/** Liest die Felder aus Formulardaten. Beim Anliegen zählen alle angekreuzten Werte. */
export const leseFormularEingabe = (daten: FormData): AnfrageEingabe =>
  leseEingabe((name) => {
    const texte = daten.getAll(name).filter((wert) => typeof wert === 'string');
    return name === 'anliegen' ? texte.join(',') : (texte[0] ?? '');
  });

/** Liest die Felder aus dem Formular und räumt Leerraum und Steuerzeichen auf. */
export function leseEingabe(hole: (name: Feldname) => string): AnfrageEingabe {
  const e = Object.fromEntries(
    FELDER.map((name) => [name, name === 'nachricht' ? mehrzeilig(hole(name)) : einzeilig(hole(name))]),
  ) as AnfrageEingabe;
  // Automatisch ausgefüllte Adressen bringen manchmal das Land mit: „D-97070“.
  e.plz = e.plz.replace(/^(?:DE?|AT?|CH)[-\s]*(?=\d)/i, '');
  return e;
}

const istEmail = (wert: string) => /^[^\s@<>(),;:"[\]\\]+@[^\s@.]+(\.[^\s@.]+)+$/.test(wert);

/** „max@müller.de“ → „max@xn--mller-kva.de“. Ist die Domain ungültig, bleibt alles, wie es ist. */
export function emailMitAsciiDomain(email: string): string {
  const at = email.lastIndexOf('@');
  const adresse = `http://${email.slice(at + 1)}`;
  return at > 0 && URL.canParse(adresse) ? `${email.slice(0, at)}@${new URL(adresse).hostname}` : email;
}

/** Fehlertexte je Feld, leeres Objekt = alles in Ordnung. Läuft gleich im Browser und auf dem Server. */
export function pruefeEingabe(e: AnfrageEingabe): Feldfehler {
  const fehler: Feldfehler = {};
  for (const name of FELDER) {
    const text = FEHLT[name];
    if (text && !e[name]) fehler[name] = text;
  }
  if (brauchtNachricht(e.anliegen) && !e.nachricht) fehler.nachricht = NACHRICHT_FEHLT;
  if (e.plz && !/^\d{4,5}$/.test(e.plz)) fehler.plz = PLZ_UNGUELTIG;
  // Das ERP erkennt die Postleitzahl nur zusammen mit einem Ort.
  if (e.plz && !e.ort) fehler.ort = ORT_FEHLT;
  const anliegen = anliegenListe(e.anliegen);
  if (anliegen.length === 0 || !anliegen.every((wert) => Object.hasOwn(ANLIEGEN, wert))) fehler.anliegen = FEHLT.anliegen;
  if (e.mitarbeiter && !Object.hasOwn(MITARBEITER, e.mitarbeiter)) fehler.mitarbeiter = FEHLT.mitarbeiter;
  if (e.datenschutz && e.datenschutz !== 'ja') fehler.datenschutz = FEHLT.datenschutz;
  if (e.email && !istEmail(e.email)) fehler.email = EMAIL_UNGUELTIG;
  for (const [name, max] of Object.entries(LAENGE) as [keyof typeof LAENGE, number][]) {
    if (e[name].length > max) fehler[name] = `Bitte kürzen Sie die Angabe auf höchstens ${max} Zeichen.`;
  }
  return fehler;
}

/**
 * Eine Zeile „Straße 5, 97070 Würzburg“. Das ERP trennt am ersten Komma in Straße und Ort, deshalb
 * steht in der Straße selbst keines. Steht alles im Straßenfeld, bleibt der Text, wie er ist.
 */
function anschrift({ strasse, plz, ort }: AnfrageEingabe): string {
  if (!ort) return strasse;
  return `${strasse.replace(/\s*,\s*/g, ' ').trim()}, ${plz} ${ort}`.replace(/ {2,}/g, ' ');
}

/** Das ERP nimmt höchstens 50 Zeichen. Passen nicht alle Anliegen hinein, endet der Text mit „u. a.“. */
export const ERP_SERVICE_MAX = 50;
const UND_ANDERE = ' u. a.';
const anliegenNamen = (anliegen: string) => anliegenListe(anliegen).map((wert) => ANLIEGEN[wert as keyof typeof ANLIEGEN]);

function serviceTyp(namen: string[]): string {
  const text = namen.join(', ');
  if (text.length <= ERP_SERVICE_MAX) return text;
  const passend = [...namen];
  while (passend.join(', ').length + UND_ANDERE.length > ERP_SERVICE_MAX) passend.pop();
  return passend.join(', ') + UND_ANDERE;
}

/** Baut den Auftrag ans ERP. Nur mit geprüfter Eingabe aufrufen. */
export function baueErpAnfrage(e: AnfrageEingabe, nachweis: { ip: string; datenschutzStand: string }) {
  const mitarbeiter = MITARBEITER_LANG[e.mitarbeiter as keyof typeof MITARBEITER];
  const namen = anliegenNamen(e.anliegen);
  const service = serviceTyp(namen);
  const kopf = [
    // Gekürzt fehlt im Titel etwas, dann steht die ganze Liste in der Nachricht.
    service.endsWith(UND_ANDERE) && `Anliegen: ${namen.join(', ')}`,
    `Gewerk: ${e.gewerk}`,
    `Betriebsgröße: ${mitarbeiter}`,
    e.programm && `Heute im Einsatz: ${e.programm}`,
  ].filter(Boolean);
  const rechnungsAnschrift = anschrift(e);

  return {
    serviceTyp: service,
    // Das ERP macht daraus den Titel, z. B. „Einrichtung - Metallbau, 6 bis 15 Mitarbeiter“.
    projektarten: [e.gewerk, mitarbeiter],
    nachricht: `${kopf.join('\n')}\n\n${e.nachricht}`.trim().slice(0, ERP_NACHRICHT_MAX),
    vorname: e.vorname,
    nachname: e.nachname,
    email: e.email,
    ...(e.telefon && { telefon: e.telefon }),
    ...(rechnungsAnschrift && { rechnungsAnschrift }),
    kundenart: 'FIRMA' as const,
    firmenname: e.firma,
    datenschutzAkzeptiert: true as const,
    consentIp: nachweis.ip.slice(0, 50),
    datenschutzVersion: nachweis.datenschutzStand,
  };
}

/** Feldnamen des ERP → Felder dieses Formulars, damit eine Ablehnung am richtigen Feld steht. */
const ERP_FELD: Record<string, Feldname> = {
  serviceTyp: 'anliegen',
  projektarten: 'gewerk',
  nachricht: 'nachricht',
  vorname: 'vorname',
  nachname: 'nachname',
  email: 'email',
  telefon: 'telefon',
  firmenname: 'firma',
  firmennameAngegeben: 'firma',
  rechnungsAnschrift: 'strasse',
  datenschutzAkzeptiert: 'datenschutz',
};

export function fehlerAusErp(felder: unknown): Feldfehler {
  const fehler: Feldfehler = {};
  if (!Array.isArray(felder)) return fehler;
  for (const roh of felder) {
    const name = typeof roh === 'string' ? ERP_FELD[roh.replace(/\[.*$/, '')] : undefined;
    if (name) fehler[name] = name === 'email' ? EMAIL_UNGUELTIG : (FEHLT[name] ?? 'Bitte prüfen Sie diese Angabe.');
  }
  return fehler;
}
