<?php
/**
 * Adressvorschläge beim Tippen, von Photon (offene OpenStreetMap-Daten). Gegenstück zu src/lib/photon.ts.
 * Der Browser fragt nur dieses Skript, nach draußen geht allein der Suchtext. Gespeichert wird er nicht.
 * Ist Photon langsam oder weg, gibt es keine Vorschläge, das Formular geht trotzdem.
 */
declare(strict_types=1);

require __DIR__ . '/intern/gemeinsam.php';

const PHOTON = 'https://photon.komoot.io/api/';
const MAX_VORSCHLAEGE = 6;

function vorschlaege(array $adressen = [], int $status = 200): never
{
    sende($status, ['vorschlaege' => $adressen]);
}

function sauber(mixed $wert): string
{
    return is_string($wert) ? mb_substr(trim((string) preg_replace('/[\p{Cc}\s]+/u', ' ', $wert)), 0, 100) : '';
}

/** Macht aus der Antwort reine Adressen. Alles andere (Koordinaten, Namen von Geschäften) fällt weg. */
function adressenAus(mixed $antwort): array
{
    $treffer = is_array($antwort) ? ($antwort['features'] ?? null) : null;
    $adressen = [];
    foreach (is_array($treffer) ? $treffer : [] as $t) {
        $p = is_array($t) ? ($t['properties'] ?? null) : null;
        if (!is_array($p) || !in_array(strtoupper(sauber($p['countrycode'] ?? '')), ['DE', 'AT', 'CH'], true)) continue;
        $nurStrasse = ($p['type'] ?? '') === 'street';
        $strasse = sauber($p[$nurStrasse ? 'name' : 'street'] ?? '');
        $ort = sauber($p['city'] ?? '');
        if ($strasse === '' || $ort === '') continue;
        $plz = sauber($p['postcode'] ?? '');
        $a = ['strasse' => $strasse, 'hausnummer' => $nurStrasse ? '' : sauber($p['housenumber'] ?? ''), 'plz' => preg_match('/^\d{4,5}$/D', $plz) ? $plz : '', 'ort' => $ort];
        $adressen[mb_strtolower(implode('|', $a))] ??= $a;
    }
    return array_slice(array_values($adressen), 0, MAX_VORSCHLAEGE);
}

if (!eigeneHerkunft()) vorschlaege([], 403);
if ($_SERVER['REQUEST_METHOD'] !== 'POST') vorschlaege([], 405);
if (erlaubt('adresse', anschluss(besucher()), 120, 300) === false) vorschlaege([], 429);

$suche = text('suche');
if (mb_strlen($suche) < 3 || mb_strlen($suche) > 120) vorschlaege();

// Treffer in der Nähe von Würzburg stehen bei gleichem Namen weiter oben. Photon will `layer` zweimal, das kann http_build_query nicht.
$abfrage = http_build_query(['q' => $suche, 'lang' => 'de', 'limit' => 12, 'lat' => '49.79', 'lon' => '9.95']) . '&layer=house&layer=street';
$abruf = curl_init(PHOTON . '?' . $abfrage);
curl_setopt_array($abruf, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
    CURLOPT_TIMEOUT_MS => 2500,
    CURLOPT_HTTPHEADER => ['Accept: application/json'],
    CURLOPT_USERAGENT => 'Adressfeld/1.0',
]);
$antwort = curl_exec($abruf);
if (!is_string($antwort) || curl_getinfo($abruf, CURLINFO_RESPONSE_CODE) !== 200) {
    // Ohne Suchtext, der gehört in kein Protokoll.
    error_log('Adressvorschläge: Photon antwortet nicht, Fehler ' . curl_errno($abruf));
    vorschlaege();
}
vorschlaege(adressenAus(json_decode($antwort, true)));
