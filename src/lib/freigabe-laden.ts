/** Holt eine Freigabe aus dem ERP und bestimmt, welchen Zustand die Seite zeigt. */
import { alsJson, ErpNichtErreichbar, freigabePfad, istUuid, rufeErp } from './erp';
import type { FreigabePosition } from './freigabe-positionen';

/** Antwort von `GET /api/internal/freigabe/{uuid}` (`FreigabeAnsichtDto`), soweit die Seite sie braucht. */
export interface FreigabeDto {
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  dokumentNummer: string | null;
  dokumentArt: string | null;
  dokumentBetrag: number | null;
  bauvorhaben: string | null;
  kundeName: string | null;
  ablaufDatum: string | null;
  akzeptiertAm: string | null;
  abgelaufen: boolean;
  /** Fehlt bei älteren Freigaben ohne Positionen, dann zeigt die Seite das PDF. */
  positionen: FreigabePosition[] | null;
  /** Summe ohne wählbare Positionen, Pauschalrabatt schon abgezogen. */
  basisNetto: number | null;
  mwstProzent: number | null;
  globalRabattProzent?: number | null;
  /** Anschreiben. Das ERP führt sie je nach Dokumentart unter verschiedenen Namen. */
  vortext?: string | null;
  vortextHtml?: string | null;
  vorText?: string | null;
  vorTextHtml?: string | null;
  nachtext?: string | null;
  nachtextHtml?: string | null;
  nachText?: string | null;
  nachTextHtml?: string | null;
  schlusstext?: string | null;
  schlusstextHtml?: string | null;
}

export type Geladen =
  | { zustand: 'offen' | 'angenommen' | 'abgelaufen' | 'zurueckgezogen'; dto: FreigabeDto }
  | { zustand: 'nicht_gefunden' | 'nicht_erreichbar' };

export type Zustand = Geladen['zustand'];

/** HTTP-Status der Seite je Zustand. */
export const HTTP_STATUS: Record<Zustand, number> = {
  offen: 200,
  angenommen: 200,
  abgelaufen: 410,
  zurueckgezogen: 410,
  nicht_gefunden: 404,
  nicht_erreichbar: 503,
};

function zustandAus(dto: FreigabeDto): 'offen' | 'angenommen' | 'abgelaufen' | 'zurueckgezogen' | null {
  switch (dto.status) {
    case 'ACCEPTED':
      return 'angenommen';
    case 'REVOKED':
      return 'zurueckgezogen';
    case 'EXPIRED':
      return 'abgelaufen';
    case 'PENDING':
      return dto.abgelaufen ? 'abgelaufen' : 'offen';
    default:
      return null;
  }
}

export async function ladeFreigabe(uuid: string | undefined): Promise<Geladen> {
  if (!istUuid(uuid)) return { zustand: 'nicht_gefunden' };
  try {
    const antwort = await rufeErp(freigabePfad(uuid));
    if (antwort.status === 404) return { zustand: 'nicht_gefunden' };
    const dto = antwort.ok ? (alsJson(antwort) as FreigabeDto | null) : null;
    const zustand = dto && zustandAus(dto);
    if (!dto || !zustand) {
      console.error(`[freigabe] Ansicht: ERP antwortet mit ${antwort.status}`);
      return { zustand: 'nicht_erreichbar' };
    }
    if (zustand === 'abgelaufen') await nimmPdfWeg(uuid);
    return { zustand, dto };
  } catch (e) {
    console.error(`[freigabe] Ansicht: ${e instanceof ErpNichtErreichbar ? e.message : 'unerwarteter Fehler'}`);
    return { zustand: 'nicht_erreichbar' };
  }
}

/** Vertrag mit dem ERP: Die Website meldet einen abgelaufenen Link, das ERP nimmt ihm dann das PDF. */
async function nimmPdfWeg(uuid: string): Promise<void> {
  try {
    await rufeErp(freigabePfad(uuid, '/pdf'), { methode: 'DELETE', zeitlimitMs: 3000 });
  } catch {
    console.warn('[freigabe] PDF eines abgelaufenen Links nicht entfernt');
  }
}
