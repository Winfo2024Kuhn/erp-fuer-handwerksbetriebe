/**
 * Bestätigungscode: anfordern, eingeben, Auftrag abschicken. Welche Antwort was bedeutet, steht in
 * `lib/freigabe-code.ts`, hier geht es nur um die Oberfläche.
 */
import {
  CODE_FORMAT_MELDUNG,
  NEUER_CODE_HINWEIS,
  istCodeGueltig,
  resendLabel,
  saeubereCode,
  werteAnnahmeMitCodeAus,
  werteCodeAnforderungAus,
  type AnnahmeMitCodeErgebnis,
  type CodeAnforderung,
} from '../../../lib/freigabe-code';
import type { Auswahl } from './auswahl';

const VERBINDUNG_FEHLT = 'Keine Verbindung. Bitte versuchen Sie es noch einmal oder rufen Sie mich an.';

interface Aufbau {
  form: HTMLFormElement;
  auswahl: Auswahl;
  /** Meldung, die zum Formular gehört und nicht zum Code, z. B. „Link abgelaufen“. */
  beiFehler(meldung: string): void;
  beiErfolg(): void;
}

async function sende(url: string, body?: FormData): Promise<{ status: number; ok: boolean; daten: unknown }> {
  const antwort = await fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body });
  return { status: antwort.status, ok: antwort.ok, daten: await antwort.json().catch(() => null) };
}

export function starteCodeFenster({ form, auswahl, beiFehler, beiErfolg }: Aufbau) {
  const fenster = document.querySelector<HTMLDialogElement>('#code-fenster')!;
  const hole = <T extends HTMLElement>(id: string) => fenster.querySelector<T>(`#${id}`)!;
  const codeForm = hole<HTMLFormElement>('code-formular');
  const feld = hole<HTMLInputElement>('code');
  const titel = hole('code-titel');
  const text = hole('code-text');
  const meldung = hole('code-meldung');
  const bestaetigen = hole<HTMLButtonElement>('code-bestaetigen');
  const neu = hole<HTMLButtonElement>('code-neu');
  const schliessen = hole<HTMLButtonElement>('code-schliessen');
  const anruf = hole('code-anruf');
  const knopfText = bestaetigen.textContent ?? '';

  /** Ein Code ist unterwegs. Erneutes Öffnen fordert keinen neuen an, sonst wäre er ungültig. */
  let verschickt = false;
  let email: string | null = null;
  let gesperrt = false;
  let fertig = false;
  let sendet = false;
  let fordertAn = false;
  let sperreBis = 0;
  let uhr: number | undefined;

  const melde = (inhalt: string, fehler = false) => {
    meldung.textContent = inhalt;
    meldung.classList.toggle('ist-fehler', fehler);
  };
  const markiere = (fehler: boolean) => {
    if (fehler) feld.setAttribute('aria-invalid', 'true');
    else feld.removeAttribute('aria-invalid');
  };
  const schreibeText = () => {
    if (!email) return void (text.textContent = 'Sie haben einen 6-stelligen Code per E-Mail bekommen.');
    const adresse = document.createElement('strong');
    adresse.textContent = email;
    text.replaceChildren('Der 6-stellige Code ging an ', adresse, '.');
  };

  const zeichneNeu = () => {
    const rest = (sperreBis - Date.now()) / 1000;
    if (rest <= 0) window.clearInterval(uhr);
    if (fordertAn) return;
    const label = resendLabel(rest);
    if (neu.textContent !== label) neu.textContent = label;
    neu.disabled = rest > 0;
  };
  const sperre = (sekunden: number) => {
    window.clearInterval(uhr);
    sperreBis = Date.now() + sekunden * 1000;
    if (sekunden > 0) uhr = window.setInterval(zeichneNeu, 250);
    zeichneNeu();
  };

  const zeigeFenster = () => {
    if (!fenster.open) fenster.showModal();
    (gesperrt ? anruf : feld).focus();
  };

  /** Zu viele Fehleingaben insgesamt: Online geht nichts mehr, es bleibt der Anruf. */
  const sperreOnline = (inhalt: string) => {
    gesperrt = true;
    window.clearInterval(uhr);
    fenster.classList.add('ist-gesperrt');
    titel.textContent = 'Bitte rufen Sie mich an';
    text.textContent = 'Ihr Angebot bleibt bestehen, nur die Freigabe über diese Seite ist zu.';
    schliessen.textContent = 'Schließen';
    melde(inhalt, true);
    zeigeFenster();
  };

  const fordereAn = async (): Promise<CodeAnforderung> => {
    try {
      const { status, daten } = await sende(fenster.dataset.codeUrl ?? '');
      return werteCodeAnforderungAus(status, daten);
    } catch {
      return { ...werteCodeAnforderungAus(0, { message: VERBINDUNG_FEHLT }), ok: false } as CodeAnforderung;
    }
  };

  const neuerCodeIstDa = (sekunden: number, hinweis: string) => {
    verschickt = true;
    schreibeText();
    feld.value = '';
    markiere(false);
    melde(hinweis);
    sperre(sekunden);
  };

  const oeffnen = async () => {
    if (verschickt || gesperrt) return zeigeFenster();
    const antwort = await fordereAn();
    if (antwort.ok) {
      email = antwort.emailMaskiert;
      neuerCodeIstDa(antwort.sperreSekunden, '');
      zeigeFenster();
    } else if (antwort.onlineGesperrt) {
      sperreOnline(antwort.meldung);
    } else if (antwort.fruehererCodeGilt) {
      // Seite neu geladen, der Code aus der letzten E-Mail gilt noch.
      neuerCodeIstDa(antwort.sperreSekunden ?? 0, 'Der Code aus der letzten E-Mail gilt noch.');
      zeigeFenster();
    } else {
      beiFehler(antwort.meldung);
    }
  };

  neu.addEventListener('click', async () => {
    if (fordertAn || neu.disabled) return;
    fordertAn = true;
    neu.disabled = true;
    neu.textContent = 'Code wird verschickt …';
    const antwort = await fordereAn();
    fordertAn = false;
    if (antwort.ok) {
      email = antwort.emailMaskiert ?? email;
      neuerCodeIstDa(antwort.sperreSekunden, NEUER_CODE_HINWEIS);
    } else if (antwort.onlineGesperrt) {
      return sperreOnline(antwort.meldung);
    } else {
      if (antwort.sperreSekunden !== null) sperre(antwort.sperreSekunden);
      else zeichneNeu();
      melde(antwort.meldung, true);
    }
    feld.focus();
  });

  const verarbeite = (ergebnis: AnnahmeMitCodeErgebnis) => {
    switch (ergebnis.art) {
      case 'ok':
        fertig = true;
        fenster.close();
        return beiErfolg();
      case 'online-gesperrt':
        return sperreOnline(ergebnis.meldung);
      case 'formular':
        melde('');
        fenster.close();
        return beiFehler(ergebnis.meldung);
      case 'code': {
        if (ergebnis.emailMaskiert) {
          email = ergebnis.emailMaskiert;
          schreibeText();
        }
        melde(ergebnis.meldung, !ergebnis.neuerCodeVerschickt);
        markiere(!ergebnis.neuerCodeVerschickt);
        if (ergebnis.codeFehler !== 'FORMAT') feld.value = '';
        if (ergebnis.sperreSekunden !== null) sperre(ergebnis.sperreSekunden);
        (ergebnis.neuerCodeNoetig && !neu.disabled ? neu : feld).focus();
      }
    }
  };

  codeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sendet || gesperrt) return;
    const code = saeubereCode(feld.value);
    if (!istCodeGueltig(code)) {
      melde(CODE_FORMAT_MELDUNG, true);
      markiere(true);
      feld.focus();
      return;
    }
    const daten = new FormData(form);
    auswahl.blockIds().forEach((id) => daten.append('ausgewaehlteAlternativen', id));
    daten.set('code', code);

    sendet = true;
    bestaetigen.setAttribute('aria-disabled', 'true');
    bestaetigen.textContent = 'Auftrag wird gesendet …';
    markiere(false);
    melde('');
    try {
      const antwort = await sende(form.action, daten);
      verarbeite(werteAnnahmeMitCodeAus(antwort.ok, antwort.status, antwort.daten));
    } catch {
      melde(VERBINDUNG_FEHLT, true);
      feld.focus();
    } finally {
      sendet = false;
      bestaetigen.removeAttribute('aria-disabled');
      bestaetigen.textContent = knopfText;
    }
  });

  feld.addEventListener('input', () => markiere(false));
  schliessen.addEventListener('click', () => {
    if (!sendet) fenster.close();
  });
  // Ist der Auftrag unterwegs, darf Escape das Fenster nicht schließen.
  fenster.addEventListener('cancel', (e) => {
    if (sendet) e.preventDefault();
  });
  fenster.addEventListener('close', () => {
    if (!fertig) form.querySelector<HTMLElement>('#weiter')?.focus();
  });

  return { oeffnen };
}
