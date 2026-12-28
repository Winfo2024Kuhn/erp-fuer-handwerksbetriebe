/** Kurzfassung der Website als Text für KI-Programme. Aus denselben Daten wie die Startseite. */
import type { APIRoute } from 'astro';
import { faqs } from '../data/faq';
import { themen } from '../data/themen';
import { absoluteUrl, GITHUB_URL } from '../site';

export const GET: APIRoute = () => {
  const text = `# Handwerkerprogramm

> Kostenlose Open-Source-Software (ERP) für Handwerksbetriebe: Angebote, E-Rechnungen (ZUGFeRD, XRechnung), Nachkalkulation, Bautagebuch und Zeiterfassung per Handy. Läuft auf einem Rechner im eigenen Betrieb. Entwickelt von Marvin Kuhn, Metallbaumeister aus Würzburg mit laufendem Studium der Wirtschaftsinformatik, der auf Wunsch auch einrichtet und betreut.

- [Startseite](${absoluteUrl()}): Funktionen, Preise der Einrichtung, häufige Fragen
${themen.map((t) => `- [${t.name}](${absoluteUrl(t.pfad)}): ${t.description}`).join('\n')}
- [Anfrage](${absoluteUrl('anfrage/')}): Kontakt aufnehmen, Demo-Zugang, Einrichtung, Betreuung oder Anpassung anfragen
- [Quellcode](${GITHUB_URL}): Lizenz AGPL v3

## Häufige Fragen

${faqs.map((f) => `### ${f.q}\n\n${f.a}`).join('\n\n')}
`;
  return new Response(text.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
