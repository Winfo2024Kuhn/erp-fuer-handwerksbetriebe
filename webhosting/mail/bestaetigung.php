<?php
/**
 * Automatische Antwort an den Anfragenden. Bewusst ohne Werbung und ohne frei getippten Text: Jeder
 * kann hier eine fremde Adresse eintragen, die Mail darf deshalb keine fremden Botschaften tragen.
 */
declare(strict_types=1);

/** Rückwärts und als Base64, wie in src/site.ts, damit Bots die Nummer nicht im Quellcode finden. */
const TELEFON = 'NzQzMDc3MSAyNjEgOTQr';

/** Nur Buchstaben und übliche Zeichen. Alles andere, etwa eine Internetadresse, fällt weg. */
function nurWorte(string $wert, int $max = 40): string
{
    return mb_strlen($wert) <= $max && preg_match('/^[\p{L}\p{M} \'’\-,&()\/]+$/u', $wert) ? $wert : '';
}

/** @param array{vorname: string, nachname: string, anliegen: string, gewerk: string, mitarbeiter: string} $e */
function bestaetigung(array $e): array
{
    $vorname = nurWorte($e['vorname']);
    $nachname = nurWorte($e['nachname']);
    $anrede = $vorname && $nachname ? "Guten Tag $vorname $nachname," : 'Guten Tag,';
    $angaben = array_filter(['Anliegen' => $e['anliegen'], 'Gewerk' => nurWorte($e['gewerk'], 60), 'Mitarbeiter' => $e['mitarbeiter']]);
    $schritte = [
        ['Ich lese Ihre Anfrage', 'Persönlich, nicht automatisch.'],
        ['Ich melde mich bei Ihnen', 'Per E-Mail oder telefonisch.'],
        ['Wir lernen uns kennen', 'Ein kurzes Gespräch über Ihren Betrieb, Ihre Abläufe und womit Sie heute arbeiten.'],
    ];
    $telefon = strrev((string) base64_decode(TELEFON));

    $text = "$anrede\n\nvielen Dank für Ihre Anfrage. Sie ist bei mir angekommen.\n\nIhre Angaben\n";
    foreach ($angaben as $name => $wert) $text .= "$name: $wert\n";
    $text .= "\nSo geht es weiter\n";
    foreach ($schritte as $i => [$titel, $satz]) $text .= ($i + 1) . ". $titel. $satz\n";
    $text .= "\nMöchten Sie etwas ergänzen? Antworten Sie einfach auf diese E-Mail.\n\nViele Grüße\nMarvin Kuhn\nMetallbaumeister\n\n"
        . "Telefon: $telefon\nE-Mail: " . POSTFACH . "\nhttps://handwerkerprogramm.com\n\n-- \n"
        . "Marvin Kuhn, Kleiststraße 11, 97072 Würzburg\nSie bekommen diese E-Mail, weil jemand mit dieser Adresse das Anfrageformular auf handwerkerprogramm.com abgeschickt hat. Waren Sie das nicht? Dann antworten Sie kurz, ich lösche die Anfrage.\n";

    return ['text' => $text, 'html' => bestaetigungHtml($anrede, $angaben, $schritte, $telefon)];
}

function bestaetigungHtml(string $anrede, array $angaben, array $schritte, string $telefon): string
{
    $h = static fn(string $wert): string => htmlspecialchars($wert, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $anruf = 'tel:' . preg_replace('/[^+\d]/', '', $telefon);
    $schrift = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";
    ob_start(); ?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Ihre Anfrage ist angekommen</title>
<style>
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
  a { color: #be123c; }
  @media (max-width: 620px) {
    .rand { padding-left: 24px !important; padding-right: 24px !important; }
    .aussen { padding: 0 !important; }
    .titel { font-size: 30px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#e4e9ef;">
<div style="display:none;max-height:0;overflow:hidden;">Ich lese sie persönlich und melde mich bei Ihnen.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e4e9ef;">
<tr><td class="aussen" align="center" style="padding:32px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;<?= $schrift ?>color:#0f172a;">
  <tr><td class="rand" style="padding:24px 40px;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td style="padding-right:12px;"><img src="cid:logo" width="40" height="40" alt="" style="display:block;border:0;"></td>
      <td style="<?= $schrift ?>font-size:18px;font-weight:bold;color:#0f172a;">Handwerkerprogramm</td>
    </tr></table>
  </td></tr>
  <tr><td class="rand" style="padding:44px 40px 46px;background:#1b2330;">
    <h1 class="titel" style="margin:0;<?= $schrift ?>font-size:36px;line-height:1.12;font-weight:bold;letter-spacing:-0.6px;color:#ffffff;">Ihre Anfrage ist angekommen</h1>
    <p style="margin:14px 0 0;<?= $schrift ?>font-size:18px;line-height:1.5;color:#dbe2ea;">Ich lese sie persönlich und melde mich bei Ihnen.</p>
  </td></tr>
  <tr><td style="height:6px;line-height:6px;font-size:0;background:#e11d48;">&nbsp;</td></tr>
  <tr><td class="rand" style="padding:40px 40px 0;<?= $schrift ?>font-size:17px;line-height:1.6;color:#0f172a;">
    <p style="margin:0 0 16px;"><?= $h($anrede) ?></p>
    <p style="margin:0;">vielen Dank für Ihre Anfrage und Ihr Interesse. Diese Angaben sind bei mir eingegangen:</p>
  </td></tr>
  <tr><td class="rand" style="padding:24px 40px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f3f5f8;">
<?php foreach ($angaben as $name => $wert): ?>
      <tr>
        <td width="120" valign="top" style="padding:14px 0 14px 20px;<?= $schrift ?>font-size:15px;line-height:1.5;color:#475569;"><?= $h($name) ?></td>
        <td valign="top" style="padding:14px 20px;<?= $schrift ?>font-size:16px;line-height:1.5;font-weight:bold;color:#0f172a;"><?= $h($wert) ?></td>
      </tr>
<?php endforeach ?>
    </table>
  </td></tr>
  <tr><td class="rand" style="padding:40px 40px 0;">
    <h2 style="margin:0 0 20px;<?= $schrift ?>font-size:22px;line-height:1.25;font-weight:bold;color:#0f172a;">So geht es weiter</h2>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<?php foreach ($schritte as $i => [$titel, $satz]): ?>
      <tr>
        <td width="52" valign="top" style="padding-bottom:20px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="36" height="36" align="center" valign="middle" style="background:#ffe4e6;border-radius:4px;<?= $schrift ?>font-size:16px;font-weight:bold;color:#be123c;"><?= $i + 1 ?></td></tr></table></td>
        <td valign="top" style="padding-bottom:20px;<?= $schrift ?>font-size:16px;line-height:1.5;color:#0f172a;"><strong><?= $h($titel) ?></strong><br><span style="color:#475569;"><?= $h($satz) ?></span></td>
      </tr>
<?php endforeach ?>
    </table>
  </td></tr>
  <tr><td class="rand" style="padding:12px 40px 40px;<?= $schrift ?>font-size:17px;line-height:1.6;color:#0f172a;">
    <p style="margin:0;">Möchten Sie etwas ergänzen? Antworten Sie einfach auf diese <span style="white-space:nowrap;">E-Mail</span>.</p>
  </td></tr>
  <tr><td class="rand" style="padding:32px 40px;background:#f3f5f8;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td valign="top" style="padding-right:20px;"><img src="cid:marvin" width="88" height="88" alt="Marvin Kuhn" style="display:block;border:0;border-radius:4px;"></td>
      <td valign="top" style="<?= $schrift ?>font-size:15px;line-height:1.6;color:#0f172a;">
        <span style="color:#475569;">Viele Grüße</span><br>
        <strong style="font-size:18px;">Marvin Kuhn</strong><br>
        Metallbaumeister<br>
        <a href="<?= $h($anruf) ?>" style="color:#be123c;font-weight:bold;text-decoration:none;"><?= $h($telefon) ?></a><br>
        <a href="mailto:<?= POSTFACH ?>" style="color:#be123c;text-decoration:none;"><?= POSTFACH ?></a>
      </td>
    </tr></table>
  </td></tr>
  <tr><td class="rand" style="padding:24px 40px 32px;<?= $schrift ?>font-size:13px;line-height:1.6;color:#475569;">
    Marvin Kuhn, Kleiststraße 11, 97072 Würzburg<br>
    <a href="https://handwerkerprogramm.com/" style="color:#475569;">handwerkerprogramm.com</a> &nbsp;·&nbsp; <a href="https://handwerkerprogramm.com/impressum/" style="color:#475569;">Impressum</a> &nbsp;·&nbsp; <a href="https://handwerkerprogramm.com/datenschutz/" style="color:#475569;">Datenschutz</a>
    <p style="margin:14px 0 0;">Sie bekommen diese E-Mail, weil jemand mit dieser Adresse das Anfrageformular auf handwerkerprogramm.com abgeschickt hat. Waren Sie das nicht? Dann antworten Sie kurz, ich lösche die Anfrage.</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>
<?php
    return (string) ob_get_clean();
}
