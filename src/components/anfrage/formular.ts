/** Anfrageformular im Browser: Schritt prüfen, senden, Fehler am Feld zeigen. Eingaben bleiben immer stehen. */
import { OHNE_SERVER } from '../../betrieb';
import { ANLIEGEN, brauchtNachricht, emailMitAsciiDomain, FELDER, leseFormularEingabe, pruefeEingabe, type Feldfehler, type Feldname } from '../../lib/anfrage-daten';
import { anfrageAlsMail } from '../../lib/anfrage-mail';
import { ersterOffenerSchritt, fehlerImSchritt, schrittVon } from '../../lib/anfrage-schritte';
import { DATENSCHUTZ_STAND } from '../../lib/freigabe-recht';
import { sucheGewerke } from '../../lib/gewerke';
import { DAUER, TURNSTILE_FELD } from '../../lib/spamschutz';
import { EMAIL } from '../../site';
import { adressfeld } from './adressfeld';
import { kombi } from './kombi';
import { starteSchritte } from './schritte';
import { turnstile, type Pruefung } from './turnstile';

const geoeffnet = performance.now();
const form = document.querySelector<HTMLFormElement>('#anfrage-formular')!;
const block = document.querySelector<HTMLElement>('#anfrage-fehler')!;
const knopf = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;

const huelle = (name: Feldname) => form.querySelector<HTMLElement>(`[data-feld="${name}"]`)!;
const eingaben = (name: Feldname) => [...huelle(name).querySelectorAll<HTMLInputElement>('input, textarea')];
const lies = () => leseFormularEingabe(new FormData(form));

/** Nur da, wenn auf dem Server Schlüssel für Turnstile hinterlegt sind. */
const wache = form.querySelector<HTMLElement>('#anfrage-turnstile');
const pruefung = wache && turnstile(wache);
const PRUEFUNG_TEXT: Record<Exclude<Pruefung['art'], 'ok'>, string> = {
  klick: 'Bitte haken Sie noch das Kästchen der Sicherheitsprüfung an und senden Sie dann noch einmal.',
  fehlt: 'Die Sicherheitsprüfung konnte nicht laden, vielleicht hält ein Werbeblocker sie auf. Bitte versuchen Sie es noch einmal.',
};

const schritte = starteSchritte(form, {
  ersterOffener: () => ersterOffenerSchritt(pruefeEingabe(lies())),
  beiWechsel: (amEnde) => {
    block.hidden = true;
    if (amEnde) pruefung?.starte();
  },
});

function zeigeFeldfehler(name: Feldname, text: string | undefined) {
  const ziel = huelle(name).querySelector<HTMLElement>('.feldfehler')!;
  ziel.textContent = text ?? '';
  ziel.hidden = !text;
  for (const el of eingaben(name)) {
    if (text) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
  }
}

/** Zeigt alle Fehler und springt zum ersten, auch in einen früheren Schritt. */
function zeigeFehler(fehler: Feldfehler) {
  for (const name of FELDER) zeigeFeldfehler(name, fehler[name]);
  const erstes = FELDER.find((name) => fehler[name]);
  if (!erstes) return;
  schritte.zurueckZu(schrittVon(erstes), () => {
    huelle(erstes).scrollIntoView({ block: 'nearest' });
    eingaben(erstes)[0].focus({ preventScroll: true });
  });
}

/** `alsMail`: Das Absenden klappt gerade nicht, dann gibt es die Angaben als fertige E-Mail. */
function zeigeBlock(text: string, code?: string, alsMail = false) {
  const mail = block.querySelector<HTMLElement>('[data-mail]')!;
  mail.hidden = !alsMail;
  if (alsMail) mail.querySelector('a')!.href = anfrageAlsMail(lies(), EMAIL);
  block.querySelector('[data-text]')!.textContent = text;
  block.querySelector('[data-code]')!.textContent = code ? `Fehlercode ${code}, falls Sie mich darauf ansprechen.` : '';
  block.hidden = false;
  block.scrollIntoView({ block: 'nearest' });
  block.focus({ preventScroll: true });
}

function zeigeErfolg(email: string) {
  schritte.beende();
  const erfolg = document.querySelector<HTMLElement>('#anfrage-erfolg')!;
  // Wer nur die Demo möchte, bekommt den Zugang per E-Mail, sonst nichts.
  const art = lies().anliegen === 'demo' ? 'demo' : 'allgemein';
  for (const satz of erfolg.querySelectorAll<HTMLElement>('[data-erfolg]')) satz.hidden = satz.dataset.erfolg !== art;
  for (const stelle of erfolg.querySelectorAll('[data-email]')) stelle.textContent = email;
  form.hidden = true;
  erfolg.hidden = false;
  erfolg.scrollIntoView({ block: 'center' });
  erfolg.focus({ preventScroll: true });
}

/** Bei „Sonstiges“ ist die Nachricht Pflicht, sonst freiwillig. Bei „Demo-Zugang“ steht bei der E-Mail, wofür sie gebraucht wird. */
function passeAnliegenAn() {
  const { anliegen } = lies();
  form.querySelector<HTMLElement>('[data-demo-hinweis]')!.hidden = !anliegen.split(',').includes('demo');
  const pflicht = brauchtNachricht(anliegen);
  huelle('nachricht').querySelector<HTMLElement>('.freiwillig')!.hidden = pflicht;
  eingaben('nachricht')[0].required = pflicht;
}

// Ein behobener Fehler verschwindet sofort, neue erscheinen erst bei „Weiter“. Gilt auch für Werte,
// die der Browser von selbst einträgt: Manche melden nur `change`.
function nachEingabe(e: Event) {
  const geaendert = (e.target as HTMLInputElement).name as Feldname;
  if (geaendert === 'anliegen') passeAnliegenAn();
  if (!FELDER.includes(geaendert)) return;
  const fehler = pruefeEingabe(lies());
  for (const name of FELDER) {
    if (!huelle(name).querySelector<HTMLElement>('.feldfehler')!.hidden && (name === geaendert || !fehler[name])) zeigeFeldfehler(name, fehler[name]);
  }
}
form.addEventListener('input', nachEingabe);
form.addEventListener('change', nachEingabe);

let sendet = false;
function beende(danach: () => void) {
  sendet = false;
  knopf.removeAttribute('aria-disabled');
  // Wer beim Senden zurückgegangen ist, sieht dort schon wieder „Weiter“.
  if (schritte.amEnde()) knopf.textContent = 'Anfrage senden';
  danach();
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (sendet || schritte.zuFrueh()) return;
  block.hidden = true;
  const eingabe = lies();
  const fehler = pruefeEingabe(eingabe);
  if (!schritte.amEnde()) {
    const offen = fehlerImSchritt(fehler, schritte.aktuell());
    zeigeFehler(offen);
    if (Object.keys(offen).length === 0) schritte.weiter();
    return;
  }
  zeigeFehler(fehler);
  if (Object.keys(fehler).length > 0) return;

  const daten = new FormData(form);
  daten.set(DAUER, String(Math.round(performance.now() - geoeffnet)));
  if (OHNE_SERVER) {
    // PHP liest gleichnamige Felder nur einmal.
    daten.set('anliegen_liste', eingabe.anliegen);
    daten.set('datenschutz_stand', DATENSCHUTZ_STAND);
    // PHP kennt keine Umlaute in der Domain.
    daten.set('email', emailMitAsciiDomain(eingabe.email));
  }
  sendet = true;
  knopf.setAttribute('aria-disabled', 'true');
  knopf.textContent = 'Wird gesendet …';
  let danach: () => void;
  const nachweis = await pruefung?.pruefe();
  if (nachweis && nachweis.art !== 'ok') return beende(() => zeigeBlock(PRUEFUNG_TEXT[nachweis.art]));
  if (nachweis) daten.set(TURNSTILE_FELD, nachweis.nachweis);
  try {
    const antwort = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: daten });
    const ergebnis = (await antwort.json().catch(() => null)) as {
      success?: boolean;
      message?: string;
      felder?: Feldfehler;
      fehlercode?: string;
    } | null;
    const felder = ergebnis?.felder ?? {};
    if (antwort.ok && ergebnis?.success) danach = () => zeigeErfolg(eingabe.email);
    else if (Object.keys(felder).length > 0) danach = () => zeigeFehler(felder);
    else danach = () => zeigeBlock(ergebnis?.message ?? 'Ihre Anfrage ist wegen eines technischen Problems nicht angekommen.', ergebnis?.fehlercode, antwort.status >= 500 || !ergebnis);
  } catch {
    danach = () => zeigeBlock('Keine Verbindung, Ihre Anfrage wurde nicht bestätigt. Bitte versuchen Sie es noch einmal.', undefined, true);
  }
  pruefung?.erneuere();
  beende(danach);
});

kombi(form.querySelector<HTMLInputElement>('#gewerk')!, { suche: (text) => sucheGewerke(text).map((name) => ({ text: name })) });
adressfeld(form);

// Links wie /anfrage?anliegen=betreuung wählen das Anliegen vor.
const wunsch = new URLSearchParams(location.search).get('anliegen');
if (wunsch && Object.hasOwn(ANLIEGEN, wunsch) && !new FormData(form).get('anliegen')) {
  form.querySelector<HTMLInputElement>(`input[name="anliegen"][value="${wunsch}"]`)!.checked = true;
}
passeAnliegenAn();
window.addEventListener('pageshow', passeAnliegenAn);
