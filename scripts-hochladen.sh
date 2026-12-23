#!/bin/bash
# Lädt dist/webspace per SFTP zu Hetzner hoch. Das Passwort fragt sftp selbst ab, gespeichert wird nichts.
set -euo pipefail
cd "$(dirname "$0")"
SERVER="${SFTP_SERVER:-www792.your-server.de}"
ADRESSE="handwerkerprogramm.com"

[ -f dist/webspace/anfrage.php ] || { echo "Paket fehlt. Zuerst: npm run webspace"; exit 1; }
ZERTIFIKAT=ja
if ! curl -s -o /dev/null -m 15 "https://$ADRESSE/"; then
  ZERTIFIKAT=nein
  echo "Hinweis: Das SSL-Zertifikat ist noch nicht aktiv. Hochladen geht trotzdem."
  echo "Bis es da ist, zeigt der Browser eine Warnung. Den Link bitte erst danach weitergeben."
  echo
fi

read -r -p "Loginname aus konsoleH, Menü (S)FTP/SSH (nicht die E-Mail-Adresse): " BENUTZER
[[ "$BENUTZER" =~ ^[A-Za-z0-9._-]+$ && "$BENUTZER" != -* ]] || { echo "Das ist kein SFTP-Loginname. Er steht in konsoleH unter (S)FTP/SSH bei FTP-Hauptbenutzer."; exit 1; }
sftp -P 22 "$BENUTZER@$SERVER" <<< "put -r dist/webspace/. public_html"

if [ "$ZERTIFIKAT" = nein ]; then
  echo "Hochladen beendet. Jetzt fehlt nur noch das SSL-Zertifikat in konsoleH."
elif [ "$(curl -sS -m 15 "https://$ADRESSE/stand.txt?$RANDOM")" = "$(cat dist/webspace/stand.txt)" ]; then
  echo "Fertig: https://$ADRESSE ist online."
else
  echo "Hochgeladen, aber online liegt noch der alte Stand. Bitte die Meldungen oben ansehen."
  exit 1
fi
