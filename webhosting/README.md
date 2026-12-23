# Website auf dem Hetzner-Webhosting

Übergangslösung, bis der eigene Server mit dem ERP läuft (`server/README.md`). Die Website besteht aus fertigen Dateien. `anfrage.php` schickt jede Anfrage als E-Mail an `info@handwerkerprogramm.com` und dem Anfragenden eine gestaltete Bestätigung. `adresse.php` holt die Adressvorschläge von Photon. Turnstile und Angebotsfreigabe gibt es erst mit dem Server.

## Bauen

```bash
npm run webspace
```

Das Ergebnis liegt in `dist/webspace`.

## Hochladen

1. In konsoleH für die Domain das kostenlose SSL-Zertifikat (Let's Encrypt) einschalten.
2. PHP auf 8.2 oder neuer stellen.
3. `npm run hochladen` ausführen und den SFTP-Benutzernamen und das Passwort aus konsoleH eingeben. Von Hand geht es auch: den **Inhalt** von `dist/webspace` nach `public_html` hochladen, auch die unsichtbaren `.htaccess`-Dateien. Die Platzhalterseite `index.htm` von Hetzner danach löschen.
4. Das Formular einmal selbst ausfüllen. Es müssen zwei E-Mails kommen: die Anfrage und die Bestätigung. An dieselbe Adresse gehen höchstens drei Bestätigungen am Tag.

## Umzug auf den Server

A- und AAAA-Eintrag auf den Server zeigen lassen, danach diese Dateien vom Webhosting löschen.
