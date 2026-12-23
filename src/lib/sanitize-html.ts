/**
 * Beschreibungen und Anschreiben kommen als HTML aus dem ERP und gehen nur durch diese
 * Positivliste auf die Seite: einfache Textauszeichnung, keine Attribute, keine Links,
 * keine Bilder. Skripte und Stile verschwinden samt Inhalt.
 */
import sanitizeHtml from 'sanitize-html';

const ERLAUBT = [
  'b', 'strong', 'i', 'em', 'u', 's', 'br', 'p', 'div', 'ul', 'ol', 'li', 'span', 'sub', 'sup', 'small',
];

export function sanitizeBeschreibungHtml(input: string | null | undefined): string {
  if (!input) return '';
  return sanitizeHtml(String(input), {
    allowedTags: ERLAUBT,
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'svg', 'math', 'title'],
  });
}

/** Ein Editor liefert „leer“ gern als `<p>&nbsp;</p>` oder als `<br>`-Kette. Das zählt nicht als Text. */
export function hatSichtbarenText(html: string | null | undefined): boolean {
  if (!html) return false;
  const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} });
  return text.replace(/&nbsp;|&#160;|\u00a0/gi, ' ').trim().length > 0;
}
