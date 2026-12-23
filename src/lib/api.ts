/** Gemeinsames Gerüst der API-Routen: Herkunft prüfen, Eingaben begrenzen, Antworten ohne Zwischenspeicher. */

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
}

/**
 * Astros `checkOrigin` prüft nur Formular-Inhaltstypen. Diese Prüfung gilt zusätzlich für jeden
 * Inhaltstyp: Schickt der Aufrufer eine Herkunft mit, muss es die eigene Seite sein.
 */
export function fremdeHerkunft(request: Request, url: URL): boolean {
  const herkunft = request.headers.get('origin');
  return herkunft !== null && herkunft !== url.origin;
}

export const HERKUNFT_FEHLT = { success: false, message: 'Diese Anfrage kam nicht von dieser Seite.' };

/** Größtes Formular dieser Website sind 4000 Zeichen Nachricht. 64 KB lassen reichlich Luft. */
export const MAX_FORMULAR_BYTES = 64 * 1024;

export type FormularErgebnis = { ok: true; daten: FormData } | { ok: false; status: 400 | 413 };

/** Liest ein Formular und bricht ab, sobald es zu groß wird, egal was `Content-Length` behauptet. */
export async function leseFormular(request: Request, maxBytes = MAX_FORMULAR_BYTES): Promise<FormularErgebnis> {
  if (Number(request.headers.get('content-length') ?? 0) > maxBytes) return { ok: false, status: 413 };
  if (!request.body) return { ok: false, status: 400 };

  const teile: BlobPart[] = [];
  let groesse = 0;
  try {
    const leser = request.body.getReader();
    for (;;) {
      const { done, value } = await leser.read();
      if (done) break;
      groesse += value.byteLength;
      if (groesse > maxBytes) {
        await leser.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      teile.push(value as BlobPart);
    }
    const inhaltstyp = request.headers.get('content-type') ?? '';
    const daten = await new Response(new Blob(teile), { headers: { 'Content-Type': inhaltstyp } }).formData();
    return { ok: true, daten };
  } catch {
    return { ok: false, status: 400 };
  }
}

/** Textfeld aus einem Formular, Dateien und Fehlendes werden zu ''. */
export function feld(daten: FormData, name: string): string {
  const wert = daten.get(name);
  return typeof wert === 'string' ? wert : '';
}
