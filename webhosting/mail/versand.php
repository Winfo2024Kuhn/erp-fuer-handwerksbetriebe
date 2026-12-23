<?php
/** Verschickt eine E-Mail vom eigenen Postfach. Nur über anfrage.php eingebunden. */
declare(strict_types=1);

const POSTFACH = 'info@handwerkerprogramm.com';

function kopftext(string $text): string
{
    return mb_encode_mimeheader($text, 'UTF-8', 'B', "\r\n");
}

/** Ein Teil der Mail, immer als Base64, damit lange Zeilen und Umlaute heil ankommen. */
function mailTeil(string $typ, string $inhalt, string $kopf = ''): string
{
    return "Content-Type: $typ\r\nContent-Transfer-Encoding: base64\r\n$kopf\r\n" . chunk_split(base64_encode($inhalt)) . "\r\n";
}

/** @param array<string, string> $kopf weitere Kopfzeilen */
function verschicke(string $an, string $betreff, string $inhaltstyp, string $inhalt, string $name, array $kopf = [], bool $fertig = false): bool
{
    $kopf += [
        'From' => kopftext($name) . ' <' . POSTFACH . '>',
        'Date' => date(DATE_RFC2822),
        'Message-ID' => '<' . bin2hex(random_bytes(12)) . '@' . substr(strrchr(POSTFACH, '@'), 1) . '>',
        'MIME-Version' => '1.0',
        'Content-Type' => $inhaltstyp,
    ];
    if (!$fertig) $kopf['Content-Transfer-Encoding'] = 'base64';
    return mail($an, kopftext($betreff), $fertig ? $inhalt : chunk_split(base64_encode($inhalt)), $kopf, '-f' . POSTFACH);
}

/** Text und gestaltete Fassung in einer Mail, die Bilder stecken mit drin und werden nicht nachgeladen. */
function verschickeGestaltet(string $an, string $betreff, string $text, string $html, array $bilder, string $name, array $kopf): bool
{
    $aussen = 'a' . bin2hex(random_bytes(12));
    $innen = 'b' . bin2hex(random_bytes(12));
    $inhalt = "--$aussen\r\n" . mailTeil('text/plain; charset=UTF-8', str_replace("\n", "\r\n", $text));
    $inhalt .= "--$aussen\r\nContent-Type: multipart/related; boundary=\"$innen\"; type=\"text/html\"\r\n\r\n";
    $inhalt .= "--$innen\r\n" . mailTeil('text/html; charset=UTF-8', $html);
    foreach ($bilder as $id => [$datei, $typ]) {
        $inhalt .= "--$innen\r\n" . mailTeil($typ, (string) file_get_contents($datei), "Content-ID: <$id>\r\nContent-Disposition: inline; filename=\"" . basename($datei) . "\"\r\n");
    }
    $inhalt .= "--$innen--\r\n\r\n--$aussen--\r\n";
    return verschicke($an, $betreff, "multipart/alternative; boundary=\"$aussen\"", $inhalt, $name, $kopf, true);
}
