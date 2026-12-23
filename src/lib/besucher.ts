/**
 * Adresse des Besuchers. Quelle ist allein Astros `clientAddress`: Das wertet `X-Forwarded-For`
 * nur aus, wenn der Host zu `security.allowedDomains` passt, und Caddy verwirft vorher alles,
 * was der Besucher selbst in diesen Kopf schreibt. Andere Köpfe wie `cf-connecting-ip`
 * kann jeder setzen, sie zählen deshalb nicht.
 */
export function besucherIp(clientAddress: string | undefined): string {
  return (clientAddress ?? '').trim().replace(/^::ffff:(?=\d+\.)/i, '').slice(0, 45);
}

/** Schlüssel für die Begrenzung. Bei IPv6 zählt das /64-Netz, sonst hätte jeder Anschluss Trillionen Versuche. */
export function anschluss(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [vorn, hinten] = ip.toLowerCase().split('::');
  const gruppen = vorn ? vorn.split(':') : [];
  if (hinten !== undefined) {
    const rest = hinten ? hinten.split(':') : [];
    while (gruppen.length + rest.length < 8) gruppen.push('0');
    gruppen.push(...rest);
  }
  return gruppen.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

/** Herkunft einer Annahme für die Beweissicherung, gekürzt auf die Feldlängen im ERP. */
export function herkunft(headers: Headers, clientAddress: string | undefined) {
  return {
    clientIp: besucherIp(clientAddress),
    userAgent: (headers.get('user-agent') ?? '').slice(0, 500),
  };
}
