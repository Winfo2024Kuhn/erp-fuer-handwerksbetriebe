<?php
/**
 * Schickt Anfragen aus dem Formular der Website als E-Mail und dem Anfragenden eine Bestätigung.
 * Übergangslösung fürs Webhosting, bis der eigene Server läuft, siehe README.md in diesem Ordner. Anfragen werden nicht gespeichert,
 * gezählt wird nur je Anschluss und Empfänger. Die ausführliche Prüfung macht der Browser (src/lib/anfrage-daten.ts).
 */
declare(strict_types=1);

require __DIR__ . '/intern/gemeinsam.php';
require __DIR__ . '/mail/versand.php';
require __DIR__ . '/mail/bestaetigung.php';

const MIN_DAUER_MS = 4000;
const MAX_JE_ANSCHLUSS = 8;
const FENSTER_S = 900;
/** Antwort-Mails: So kann niemand über das Formular ein fremdes Postfach fluten. Die Anfrage selbst kommt trotzdem an. */
const ANTWORTEN_JE_EMPFAENGER = 3;
const ANTWORTEN_JE_STUNDE = 30;

const ANLIEGEN = ['demo' => 'Demo-Zugang', 'einrichtung' => 'Einrichtung', 'betreuung' => 'Betreuung', 'anpassung' => 'Anpassung', 'beratung' => 'Beratung', 'sonstiges' => 'Sonstiges'];
const MITARBEITER = ['1' => 'Nur ich', '2-5' => '2 bis 5', '6-15' => '6 bis 15', '16+' => 'Mehr als 15'];
/** Feld => Höchstlänge */
const LAENGE = ['gewerk' => 100, 'programm' => 200, 'nachricht' => 4000, 'firma' => 200, 'vorname' => 100, 'nachname' => 100, 'email' => 255, 'telefon' => 50, 'strasse' => 150, 'plz' => 10, 'ort' => 100];
const PFLICHT = ['gewerk', 'firma', 'vorname', 'nachname', 'email'];

function antworte(int $status, string $text = '', array $felder = []): never
{
    $daten = ['success' => $status === 201];
    if ($text !== '') $daten['message'] = $text;
    if ($felder) $daten['felder'] = $felder;
    sende($status, $daten);
}

if (!eigeneHerkunft()) antworte(403, 'Diese Anfrage kam nicht von der Website.');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') antworte(405, 'Hier kommen nur Anfragen aus dem Formular an.');
if (erlaubt('anfrage', anschluss(besucher()), MAX_JE_ANSCHLUSS, FENSTER_S) === false) antworte(429, 'Von Ihrem Anschluss kamen gerade viele Anfragen. Bitte versuchen Sie es in einer Viertelstunde noch einmal.');

// Köderfeld und Mindestzeit wie in src/lib/spamschutz.ts
if (text('pruefwert') !== '') antworte(422, 'Der Spamschutz hat Ihre Anfrage aufgehalten. Bitte schreiben Sie mir eine E-Mail oder rufen Sie mich an.');
$dauer = text('dauer');
if (!ctype_digit($dauer) || (int) $dauer < MIN_DAUER_MS) antworte(422, 'Das ging zu schnell für den Spamschutz. Bitte senden Sie in ein paar Sekunden noch einmal.');

$e = [];
$fehler = [];
foreach (LAENGE as $name => $max) {
    $e[$name] = text($name, $name === 'nachricht');
    if (mb_strlen($e[$name]) > $max) $fehler[$name] = "Bitte kürzen Sie die Angabe auf höchstens $max Zeichen.";
    elseif ($e[$name] === '' && in_array($name, PFLICHT, true)) $fehler[$name] = 'Bitte füllen Sie dieses Feld aus.';
}
if ($e['email'] !== '' && !filter_var($e['email'], FILTER_VALIDATE_EMAIL)) $fehler['email'] = 'Bitte prüfen Sie die E-Mail-Adresse, z. B. name@firma.de.';

// PHP behält bei gleichnamigen Feldern nur das letzte, deshalb schickt der Browser die Anliegen zusätzlich mit Komma.
$gewaehlt = array_unique(array_filter(explode(',', text('anliegen_liste'))));
$anliegen = array_intersect_key(ANLIEGEN, array_flip($gewaehlt));
if (!$anliegen || count($anliegen) !== count($gewaehlt)) $fehler['anliegen'] = 'Bitte wählen Sie aus, worum es geht.';
if (isset($anliegen['sonstiges']) && $e['nachricht'] === '') $fehler['nachricht'] = 'Bitte schreiben Sie kurz, worum es geht.';
$mitarbeiter = MITARBEITER[text('mitarbeiter')] ?? '';
if ($mitarbeiter === '') $fehler['mitarbeiter'] = 'Bitte wählen Sie aus, wie viele Sie sind.';
if (text('datenschutz') !== 'ja') $fehler['datenschutz'] = 'Bitte bestätigen Sie die Datenschutzerklärung.';
if ($fehler) antworte(400, 'Bitte prüfen Sie die markierten Felder.', $fehler);

$zeilen = [
    'Anliegen' => implode(', ', $anliegen),
    'Gewerk' => $e['gewerk'],
    'Mitarbeiter' => $mitarbeiter,
    'Heutiges Programm' => $e['programm'],
    'Firma' => $e['firma'],
    'Name' => "{$e['vorname']} {$e['nachname']}",
    'E-Mail' => $e['email'],
    'Telefon' => $e['telefon'],
    'Straße' => $e['strasse'],
    'Ort' => trim("{$e['plz']} {$e['ort']}"),
];
$inhalt = '';
foreach (array_filter($zeilen, fn(string $wert) => $wert !== '') as $name => $wert) $inhalt .= "$name: $wert\n";
if ($e['nachricht'] !== '') $inhalt .= "\nNachricht:\n{$e['nachricht']}\n";
$stand = preg_match('/^\d{4}-\d{2}-\d{2}$/', text('datenschutz_stand')) ? text('datenschutz_stand') : 'unbekannt';
$zeit = (new DateTimeImmutable('now', new DateTimeZone('Europe/Berlin')))->format('d.m.Y H:i');
$inhalt .= "\n-- \nGesendet über das Anfrageformular am $zeit Uhr.\nDatenschutzerklärung bestätigt, Fassung $stand.\n";

if (!verschicke(POSTFACH, 'Anfrage: ' . mb_substr($e['firma'], 0, 80), 'text/plain; charset=UTF-8', str_replace("\n", "\r\n", $inhalt), 'Anfrageformular', ['Reply-To' => $e['email']])) {
    error_log('Anfrage: Mail an das eigene Postfach ging nicht raus');
    antworte(502, 'Ihre Anfrage ist wegen eines technischen Problems nicht angekommen.');
}

// Die Anfrage ist sicher angekommen. Klappt die Antwort-Mail nicht, stört das den Besucher nicht.
// Lässt sich nicht zählen, geht vorsichtshalber keine Antwort-Mail raus.
if (!erlaubt('empfaenger', mb_strtolower($e['email']), ANTWORTEN_JE_EMPFAENGER, 86400) || !erlaubt('antworten', 'alle', ANTWORTEN_JE_STUNDE, 3600)) {
    error_log('Anfrage: Antwort-Mail ausgelassen, Grenze erreicht');
    antworte(201);
}
try {
    $antwort = bestaetigung(['vorname' => $e['vorname'], 'nachname' => $e['nachname'], 'anliegen' => implode(', ', $anliegen), 'gewerk' => $e['gewerk'], 'mitarbeiter' => $mitarbeiter]);
    $bilder = ['logo' => [__DIR__ . '/mail/logo.png', 'image/png'], 'marvin' => [__DIR__ . '/mail/marvin.jpg', 'image/jpeg']];
    // Die Kennzeichnung verhindert, dass sich zwei automatische Antworten gegenseitig schreiben.
    $kopf = ['Reply-To' => POSTFACH, 'Auto-Submitted' => 'auto-replied', 'X-Auto-Response-Suppress' => 'All'];
    if (!verschickeGestaltet($e['email'], 'Ihre Anfrage ist angekommen', $antwort['text'], $antwort['html'], $bilder, 'Marvin Kuhn', $kopf)) error_log('Anfrage: Antwort-Mail ging nicht raus');
} catch (Throwable $fehlschlag) {
    error_log('Anfrage: Antwort-Mail ging nicht raus, ' . $fehlschlag::class);
}
antworte(201);
