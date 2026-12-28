# Internetseite: Handwerkerprogramm

Website für das [Handwerkerprogramm](https://github.com/Winfo2024Kuhn/ERP-System-fuer-Handwerksbetriebe), ein kostenloses Open-Source-ERP für Handwerksbetriebe. Adresse: <https://handwerkerprogramm.com>.

Gebaut mit [Astro](https://astro.build), ohne Tracking und Cookies. Der Browser lädt nichts von fremden Servern, außer Cloudflare Turnstile im letzten Schritt des Anfrageformulars. Die Seiten sind statisch. Nur das Anfrageformular und die Angebotsfreigabe laufen über einen kleinen Node-Server, der mit dem ERP spricht. Für Adressvorschläge im Formular fragt dieser Server den offenen Dienst [Photon](https://photon.komoot.io) und schickt nur den getippten Suchtext.

## Lokal starten

Node.js 22.12 oder neuer.

```bash
npm ci
npm run dev
```

Für Anfrage und Freigabe `.env.example` nach `.env` kopieren. Zum Ausprobieren ohne ERP gibt es einen Nachbau mit erfundenen Daten: `node e2e/mock-erp.mjs`, für die Adressvorschläge `node e2e/mock-photon.mjs`.

## Prüfen

```bash
npm run typecheck
npm test
SITE_URL=https://handwerkerprogramm.com npm run build
npm run check
```

`npm run check` bricht ab, wenn in `src/site.ts` eine Pflichtangabe für Impressum oder Datenschutz fehlt.

## Veröffentlichen

Website und ERP laufen in Containern auf einem Server, siehe [server/README.md](server/README.md).

Bis der Server steht, läuft die Website auf normalem Webhosting: `npm run webspace` baut reine Dateien, Anfragen gehen über PHP als E-Mail raus, siehe [webhosting/README.md](webhosting/README.md).

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/site.ts` | E-Mail, GitHub-Link, Anbieterangaben fürs Impressum |
| `src/pages/` | Seiten und die Schnittstellen unter `api/` |
| `src/components/` | Bausteine der Startseite, des Formulars und der Freigabe |
| `src/lib/` | Prüfungen, Spamschutz, Adresssuche und Verbindung zum ERP |
| `src/styles/tokens.css` | Farben, Schriftgrößen, Abstände (Regeln in `DESIGN.md`) |
| `public/img/` | Bildschirmfotos und Videos mit Demo-Daten |
| `server/` | Docker, Caddy und Anleitung für den Server |
| `scripts/aufnahmen/` | Nimmt Bildschirmfotos und Filme aus der Demo neu auf: `npm run bilder [Name …]`, `npm run film` (Vorbereitung steht in `demo.mjs`) |
| `scripts-vorschaubild.mjs` | Erzeugt das Bild, das beim Teilen des Links erscheint: `npm run build`, dann `npm run vorschaubild` |
| `webhosting/` | PHP-Skripte und Anleitung fürs Webhosting |

Die alte Adresse auf GitHub Pages leitet dauerhaft auf handwerkerprogramm.com weiter (Einstellung „Custom domain“). Projekt und Einstellung deshalb nicht löschen.
