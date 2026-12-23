/** Vorschläge für das Feld „Gewerk“. Eigener Text ist immer erlaubt, die Liste hilft nur beim Tippen. */
import { vereinheitlicht } from './suchtext';

// Metallbauer steht vorn, weil das Programm aus dem Metallbau kommt. Danach nach Alphabet.
export const GEWERKE = [
  'Metallbauer', 'Bäckerei', 'Bauunternehmen', 'Bodenleger', 'Brunnenbau', 'Dachdeckerei', 'Elektro', 'Estrichleger', 'Fensterbau', 'Fleischerei / Metzgerei',
  'Fliesenleger', 'Garten- und Landschaftsbau', 'Gebäudereinigung', 'Gerüstbau', 'Glaserei', 'Hausmeisterservice', 'Heizung und Sanitär',
  'Holzbau', 'Kälte- und Klimatechnik', 'Kfz-Werkstatt', 'Küchenbau', 'Landmaschinentechnik', 'Lüftungsbau', 'Malerbetrieb', 'Maschinenbau',
  'Maurerbetrieb', 'Messebau', 'Ofenbau', 'Parkettleger', 'Pflasterbau', 'Photovoltaik', 'Raumausstattung', 'Rollladen und Sonnenschutz',
  'Sattlerei', 'Schilder und Lichtreklame', 'Schlosserei', 'Schmiede', 'Schreinerei / Tischlerei', 'Spenglerei / Klempnerei', 'Stahlbau',
  'Steinmetz', 'Straßen- und Tiefbau', 'Stuckateur', 'Treppenbau', 'Trockenbau', 'Zaunbau', 'Zerspanung', 'Zimmerei',
] as const;

/** Andere Namen, unter denen Leute ihr Gewerk suchen. */
const AUCH_BEKANNT: Partial<Record<(typeof GEWERKE)[number], string[]>> = {
  Metallbauer: ['Schlosser', 'Stahlbau', 'Schweißer'],
  Bäckerei: ['Bäcker'],
  Elektro: ['Elektriker', 'Elektroniker'],
  'Fleischerei / Metzgerei': ['Fleischer', 'Metzger'],
  'Garten- und Landschaftsbau': ['Galabau', 'Gärtner'],
  'Heizung und Sanitär': ['Installateur', 'SHK', 'Klempner', 'Heizungsbauer'],
  'Kfz-Werkstatt': ['Mechaniker', 'Autowerkstatt'],
  Photovoltaik: ['Solar', 'PV'],
  Stuckateur: ['Gipser', 'Verputzer'],
  Zerspanung: ['Dreher', 'Fräser'],
  Zimmerei: ['Zimmerer', 'Zimmermann'],
};

/** Treffer am Wortanfang zuerst, danach Treffer mitten im Wort. Ohne Text die ganze Liste. */
export function sucheGewerke(text: string): string[] {
  const gesucht = vereinheitlicht(text);
  if (!gesucht) return [...GEWERKE];
  const amWortanfang: string[] = [];
  const mittendrin: string[] = [];
  for (const gewerk of GEWERKE) {
    const name = vereinheitlicht(gewerk);
    const woerter = [name, ...name.split(/[\s/-]+/), ...(AUCH_BEKANNT[gewerk] ?? []).map(vereinheitlicht)];
    // „Treppenbauer“ soll auch „Treppenbau“ finden
    if (woerter.some((wort) => wort.startsWith(gesucht) || (wort.endsWith('bau') && `${wort}er`.startsWith(gesucht)))) amWortanfang.push(gewerk);
    else if (name.includes(gesucht)) mittendrin.push(gewerk);
  }
  return [...amWortanfang, ...mittendrin];
}
