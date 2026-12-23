<?php
/** Gemeinsames für anfrage.php und adresse.php: Antwort, Eingaben lesen, Herkunft prüfen, Aufrufe zählen. */
declare(strict_types=1);

const HERKUNFT = ['https://handwerkerprogramm.com', 'https://www.handwerkerprogramm.com'];

ini_set('display_errors', '0');
mb_internal_encoding('UTF-8');

function sende(int $status, array $daten): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex');
    echo json_encode($daten, JSON_UNESCAPED_UNICODE);
    exit;
}

function eigeneHerkunft(): bool
{
    return in_array($_SERVER['HTTP_ORIGIN'] ?? '', HERKUNFT, true);
}

/** Text ohne Steuerzeichen. Einzeilige Felder verlieren auch Umbrüche, so kommt keine fremde Kopfzeile in die Mail. */
function text(string $name, bool $mehrzeilig = false): string
{
    $wert = $_POST[$name] ?? '';
    if (!is_string($wert) || !mb_check_encoding($wert, 'UTF-8')) return '';
    if ($mehrzeilig) return trim(preg_replace('/[^\P{Cc}\n\t]/u', '', str_replace(["\r\n", "\r"], "\n", $wert)));
    return trim(preg_replace('/[\p{Cc}\s]+/u', ' ', $wert));
}

/** Adresse des Besuchers. Steht ein interner Proxy davor, nennt er sie als letzten Eintrag in X-Forwarded-For. */
function besucher(): string
{
    $direkt = $_SERVER['REMOTE_ADDR'] ?? '';
    if (filter_var($direkt, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return $direkt;
    $kette = explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '');
    return trim(end($kette)) ?: $direkt;
}

/** Schlüssel zum Zählen. Bei IPv6 zählt das /64-Netz, sonst hätte jeder Anschluss Trillionen Versuche (wie src/lib/besucher.ts). */
function anschluss(string $ip): string
{
    $roh = @inet_pton($ip);
    if ($roh === false || strlen($roh) !== 16) return $ip;
    if (str_starts_with($roh, str_repeat("\0", 10) . "\xff\xff")) return (string) inet_ntop(substr($roh, 12));
    return bin2hex(substr($roh, 0, 8));
}

/**
 * Zählt den Aufruf und sagt, ob er noch erlaubt ist, `null` wenn sich nicht zählen lässt.
 * Gespeichert wird nur eine Prüfsumme von `$wer`, nach dem Fenster kommt sie beim nächsten Aufruf weg.
 */
function erlaubt(string $art, string $wer, int $max, int $fensterS): ?bool
{
    $ordner = sys_get_temp_dir() . "/hp-$art";
    if (!is_dir($ordner) && !@mkdir($ordner, 0700) && !is_dir($ordner)) {
        error_log("Zähler $art: Ordner lässt sich nicht anlegen");
        return null;
    }
    foreach (glob("$ordner/*") ?: [] as $datei) {
        if ((@filemtime($datei) ?: 0) < time() - $fensterS) @unlink($datei);
    }
    $datei = $ordner . '/' . hash('sha256', date('Y-m-d') . __FILE__ . $wer);
    clearstatcache();
    if (is_file($datei) && filesize($datei) >= $max) return false;
    $beginn = is_file($datei) ? filemtime($datei) : time();
    if (@file_put_contents($datei, '.', FILE_APPEND | LOCK_EX) === false) {
        error_log("Zähler $art: Datei lässt sich nicht schreiben");
        return null;
    }
    @touch($datei, $beginn ?: time());
    return true;
}
