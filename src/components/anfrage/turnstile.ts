/**
 * Cloudflare Turnstile im Browser. Das Skript von Cloudflare lädt erst, wenn der letzte Schritt
 * offen ist. Meist läuft die Prüfung unsichtbar, nur im Zweifel erscheint ein Kästchen zum Anklicken.
 */
interface Turnstile {
  render(ziel: HTMLElement, optionen: Record<string, unknown>): string;
  reset(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SKRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const WARTEN_MS = 12_000;
/** Schmaler passt das normale Kästchen nicht. */
const MIN_BREITE = 300;

/** Nachweis für den Server, `klick`, wenn der Besucher das Kästchen anklicken muss, sonst `fehlt`. */
export type Pruefung = { art: 'ok'; nachweis: string } | { art: 'klick' | 'fehlt' };

export function turnstile(ziel: HTMLElement) {
  let nachweis = '';
  let id: string | null = null;
  let laedt = false;
  let klickNoetig = false;
  let melde: (() => void) | null = null;

  const setzeKlick = (noetig: boolean) => {
    klickNoetig = noetig;
    ziel.toggleAttribute('data-sichtbar', noetig);
  };

  function zeige() {
    laedt = false;
    if (id !== null || !window.turnstile) return;
    const breite = ziel.parentElement!.clientWidth;
    id = window.turnstile.render(ziel, {
      sitekey: ziel.dataset.sitekey,
      action: 'anfrage',
      appearance: 'interaction-only',
      size: breite < MIN_BREITE ? 'compact' : 'flexible',
      theme: 'light',
      language: 'de',
      'response-field': false,
      callback: (wert: string) => {
        nachweis = wert;
        setzeKlick(false);
        melde?.();
      },
      'expired-callback': () => void (nachweis = ''),
      'error-callback': () => void (nachweis = ''),
      'before-interactive-callback': () => {
        setzeKlick(true);
        melde?.();
      },
    });
  }

  function starte() {
    if (id !== null || laedt) return;
    if (window.turnstile) return zeige();
    laedt = true;
    const skript = document.createElement('script');
    skript.src = SKRIPT;
    skript.async = true;
    skript.addEventListener('load', zeige);
    // Zum Beispiel ein Werbeblocker. Beim nächsten Senden kommt ein neuer Versuch.
    skript.addEventListener('error', () => {
      laedt = false;
      skript.remove();
      melde?.();
    });
    document.head.append(skript);
  }

  return {
    starte,
    async pruefe(): Promise<Pruefung> {
      starte();
      if (!nachweis && !klickNoetig) {
        await new Promise<void>((fertig) => {
          const uhr = setTimeout(fertig, WARTEN_MS);
          melde = () => {
            clearTimeout(uhr);
            fertig();
          };
        });
        melde = null;
      }
      if (nachweis) return { art: 'ok', nachweis };
      return { art: klickNoetig ? 'klick' : 'fehlt' };
    },
    /** Ein Nachweis gilt nur für einen Versuch. */
    erneuere() {
      nachweis = '';
      setzeKlick(false);
      if (id !== null) window.turnstile?.reset(id);
    },
  };
}
