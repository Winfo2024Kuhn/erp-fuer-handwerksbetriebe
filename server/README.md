# Website und ERP auf einem Server

Für einen Server mit 8 GB RAM, Ubuntu 24.04 oder Debian 12, Intel/AMD. Docker und Tailscale sind installiert.

## 1. ERP einrichten

Das Docker-Paket aus dem ERP-Projekt (`deployment/docker-server`) wie in dessen Anleitung einrichten, dabei:

| Datei | Eintrag | Warum |
| --- | --- | --- |
| `.env` | `APP_ADRESSE=127.0.0.1` | Das ERP ist nicht im Internet erreichbar |
| `.env` | `LOKALER_PROXY=ja` | nötig für `tailscale serve` |
| `.env` | `FREIGABE_PUBLIC_BASE_URL=https://handwerkerprogramm.com` | Adresse in den Freigabe-Links |
| `app.env` | `WEBSITE_INTERNAL_API_KEY=…` | gemeinsamer Schlüssel, `openssl rand -base64 32` |

`APP_ADRESSE=127.0.0.1` ist Pflicht: Docker öffnet Ports an der Firewall des Servers vorbei.

Danach `tailscale serve --bg 8080`. Das ERP öffnet sich nur auf Geräten im eigenen Tailscale-Netz.

## 2. Domain

Bei der Domain A- und AAAA-Eintrag (auch für `www`) auf den Server zeigen lassen. Hat der Server kein IPv6, keinen AAAA-Eintrag setzen. MX, SPF und DKIM bleiben beim Mail-Anbieter.

Von außen offen sein müssen nur 80 und 443.

## 3. Website starten

In `src/site.ts` muss `HOSTER` eingetragen sein, sonst bricht der Bau ab.

```bash
cp server/.env.example server/.env
```

Werte eintragen. Für den Spamschutz im Anfrageformular bei Cloudflare unter „Turnstile“ ein Widget anlegen (Domain `handwerkerprogramm.com`, Modus „Managed“) und beide Schlüssel in `server/.env` eintragen. Die Domain muss dafür nicht zu Cloudflare umziehen. Ohne die Schlüssel ist Turnstile aus, Köderfeld, Mindestzeit und Bremse gelten immer.

Dann:

```bash
docker compose -f server/docker-compose.yml up -d --build
```

## Aktualisieren

`git pull`, danach derselbe Befehl wie oben. Die Seite nennt die neueste ERP-Version vom Zeitpunkt des Bauens.

## Prüfen

- `https://handwerkerprogramm.com` lädt, `http://` leitet um.
- `http://<Server-IP>:8080` antwortet **nicht**.
- Eine Test-Anfrage erscheint im ERP. Einmal über WLAN und einmal über Mobilfunk senden: Im ERP muss jeweils die echte IP-Adresse stehen, keine mit `172.` oder `fd`.
- Ein Test-Angebot lässt sich über den Link freigeben.

## Sicherung

Die Website speichert nichts. Gesichert werden muss das ERP, und zwar an einen Ort außerhalb dieses Servers (`SICHERUNG_CLOUD`, siehe Anleitung des ERP).
