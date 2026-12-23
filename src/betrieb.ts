/**
 * Zwei Arten, diese Website zu betreiben:
 * - eigener Server (Standard): Anfragen und Angebotsfreigabe laufen über das ERP, siehe server/README.md.
 * - ohne Server (`PUBLIC_OHNE_SERVER=ja` beim Bauen): reine Dateien fürs Webhosting. Anfragen
 *   verschickt dort ein PHP-Skript als E-Mail, siehe webhosting/README.md.
 */
export const OHNE_SERVER = import.meta.env.PUBLIC_OHNE_SERVER === 'ja';

/** Wohin das Anfrageformular schickt. */
export const ANFRAGE_ZIEL = OHNE_SERVER ? '/anfrage.php' : '/api/anfrage';

/** Wer beim Tippen Adressen vorschlägt. */
export const ADRESSE_ZIEL = OHNE_SERVER ? '/adresse.php' : '/api/adresse';
