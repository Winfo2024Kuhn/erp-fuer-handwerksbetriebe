// @ts-check
import { createHash } from 'node:crypto';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import sitemap from '@astrojs/sitemap';
import { KOPF_SKRIPT } from './src/kopf-skript.mjs';

// Öffentliche Adresse der Seite, z. B. https://handwerkerprogramm.com. Wird beim Bauen gebraucht (Canonical,
// Sitemap) und legt fest, welchem Host der Server hinter dem Proxy vertraut.
// Ohne Angabe gilt localhost; `npm run check` lässt so einen Build nicht online gehen.
const site = new URL(process.env.SITE_URL || 'http://localhost:4321');

// Reine Dateien fürs Webhosting, siehe src/betrieb.ts
const ohneServer = process.env.PUBLIC_OHNE_SERVER === 'ja';

export default defineConfig({
  site: site.origin,
  // Seiten sind vorab gebaut. Nur Seiten mit `export const prerender = false`
  // (Freigabe, API) laufen auf dem Server und sprechen mit dem ERP.
  output: 'static',
  adapter: node({ mode: 'standalone' }),
  trailingSlash: 'ignore',
  compressHTML: true,
  security: {
    // Hinter Caddy kommt die echte Adresse per X-Forwarded-*. Nur der eigene Host zählt.
    // Damit stimmt auch der Herkunftsvergleich (checkOrigin) bei Formularen.
    allowedDomains: [{ hostname: site.hostname, protocol: site.protocol.replace(':', '') }],
    checkOrigin: true,
    csp: {
      // Astro kennt nur Skripte, die es selbst bündelt.
      scriptDirective: { hashes: [`sha256-${createHash('sha256').update(KOPF_SKRIPT).digest('base64')}`] },
      directives: [
        "default-src 'self'",
        "img-src 'self' data: blob:",
        "media-src 'self'",
        "font-src 'self'",
        "connect-src 'self'",
        "frame-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
    },
  },
  integrations: [
    {
      name: 'anfrage-ohne-server',
      hooks: {
        'astro:route:setup': ({ route }) => {
          if (ohneServer && route.component.endsWith('src/pages/anfrage.astro')) route.prerender = true;
        },
      },
    },
    sitemap({
      // Kein lastmod: Das Baudatum wäre bei jedem Bauen neu, auch ohne geänderten Inhalt.
      filter: (page) => !/\/(impressum|datenschutz|freigabe|api)(\/|$)/.test(page),
    }),
  ],
});
