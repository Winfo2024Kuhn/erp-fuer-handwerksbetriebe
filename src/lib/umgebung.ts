/**
 * Einstellungen aus der Umgebung, bei jedem Aufruf frisch gelesen.
 *
 * Bewusst nur `process.env` und nie `import.meta.env`: Vite setzt Werte aus `import.meta.env`
 * beim Bauen als Text ein, der ERP-Schlüssel stünde dann im fertigen Paket.
 */
if (import.meta.env.MODE === 'development') {
  try {
    // Im Dev-Server liegt die Umgebung in .env. Schon gesetzte Werte behalten Vorrang.
    process.loadEnvFile();
  } catch {
    // Keine .env vorhanden, dann gilt nur die Umgebung der Shell.
  }
}

const lies = (name: string): string | null => process.env[name]?.trim() || null;

/** Adresse des ERP ohne Schrägstrich am Ende, `null` ohne Einrichtung. */
export const erpBasis = (): string | null => lies('ERP_BASE_URL')?.replace(/\/+$/, '') ?? null;

/** Gemeinsamer Schlüssel für `/api/internal/**`. Ohne ihn antwortet das ERP mit 401. */
export function erpHeader(): Record<string, string> {
  const schluessel = lies('ERP_INTERNAL_API_KEY');
  return schluessel ? { 'X-ERP-Website-Key': schluessel } : {};
}

/** Adressdienst Photon. Eine andere Adresse braucht nur der Nachbau in e2e/ oder ein eigener Photon-Server. */
export const photonUrl = (): string => lies('PHOTON_URL') ?? 'https://photon.komoot.io/api/';

/** Schlüssel für Cloudflare Turnstile. Fehlt einer, ist die Prüfung im Browser und auf dem Server aus. */
export function turnstileSchluessel(): { oeffentlich: string; geheim: string } | null {
  const oeffentlich = lies('TURNSTILE_SITE_KEY');
  const geheim = lies('TURNSTILE_SECRET_KEY');
  return oeffentlich && geheim ? { oeffentlich, geheim } : null;
}
