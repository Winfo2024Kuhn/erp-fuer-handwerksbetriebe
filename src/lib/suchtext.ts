/** Vergleichen und Hervorheben ohne Rücksicht auf Groß/Klein und Umlaute („Dächer“ = „daecher“). */
const ERSATZ: Record<string, string> = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };
const klein = (zeichen: string) => ERSATZ[zeichen.toLowerCase()] ?? zeichen.toLowerCase();

export const vereinheitlicht = (text: string): string => [...text.normalize('NFC')].map(klein).join('').trim();

/**
 * Teilt den Text in „davor, Treffer, danach“. Passt die Eingabe nur vorn („Musterstr 5“ in
 * „Musterstraße“), zählt der längste passende Anfang ab zwei Zeichen.
 */
export function trefferTeile(text: string, eingabe: string): [string, string, string] {
  const zeichen = [...text.normalize('NFC')];
  // Zu jedem Zeichen der vereinheitlichten Form die Stelle im Original.
  const stellen: number[] = [];
  let flach = '';
  zeichen.forEach((z, i) => {
    for (const teil of klein(z)) {
      flach += teil;
      stellen.push(i);
    }
  });
  const gesucht = vereinheitlicht(eingabe);
  for (let laenge = gesucht.length; laenge >= Math.min(2, gesucht.length) && laenge > 0; laenge--) {
    const von = flach.indexOf(gesucht.slice(0, laenge));
    if (von < 0) continue;
    const start = stellen[von];
    const ende = stellen[von + laenge - 1] + 1;
    return [zeichen.slice(0, start).join(''), zeichen.slice(start, ende).join(''), zeichen.slice(ende).join('')];
  }
  return [text, '', ''];
}
