// Titel, Beschreibung und strukturierte Daten der Startseite
import { GITHUB_URL, LINKEDIN_URL, absoluteUrl, type Release } from '../site';
import { faqs } from './faq';

export const title = 'Kostenlose Handwerkersoftware mit E-Rechnung und Zeiterfassung';
export const description =
  'Rechnungsprogramm mit E-Rechnung, Zeiterfassung per Handy, Bautagebuch und Nachkalkulation. Kostenlos und Open Source, aus dem Metallbau. Einrichtung auf Wunsch.';

/** Erscheint unter dem Vorschaubild, wenn jemand den Link teilt. */
export const teilen = {
  titel: 'Handwerkerprogramm – kostenlos für Ihren Betrieb',
  text: 'Angebote, E-Rechnungen, Zeiterfassung per Handy und Nachkalkulation. Gebaut von einem Metallbaumeister.',
};

const klar = (text: string) => text.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-');

export function strukturierteDaten(release: Release | null) {
  const releaseIso = release?.datum.toISOString().slice(0, 10);
  const home = absoluteUrl();
  const person = `${home}#marvin`;
  const software = `${home}#software`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': `${home}#website`, url: home, name: 'Handwerkerprogramm', inLanguage: 'de-DE' },
      {
        '@type': 'WebPage',
        '@id': `${home}#webpage`,
        url: home,
        name: title,
        isPartOf: { '@id': `${home}#website` },
        about: { '@id': software },
        author: { '@id': person },
        inLanguage: 'de-DE',
      },
      {
        '@type': 'Person',
        '@id': person,
        name: 'Marvin Kuhn',
        url: home,
        jobTitle: 'Metallbaumeister',
        hasCredential: { '@type': 'EducationalOccupationalCredential', credentialCategory: 'Meisterbrief', name: 'Metallbaumeister' },
        knowsAbout: ['Metallbau', 'EN 1090', 'Handwerkersoftware', 'E-Rechnung', 'Wirtschaftsinformatik'],
        image: absoluteUrl('img/marvin-kuhn.webp'),
        address: { '@type': 'PostalAddress', addressLocality: 'Würzburg', addressRegion: 'Bayern', addressCountry: 'DE' },
        sameAs: ['https://github.com/Winfo2024Kuhn', LINKEDIN_URL],
        subjectOf: {
          '@type': 'VideoObject',
          name: 'ERP selbst bauen mit KI: ERP System für Handwerk mit Claude AI',
          url: 'https://www.youtube.com/watch?v=Lj2duC8ZwYc',
          thumbnailUrl: 'https://i.ytimg.com/vi/Lj2duC8ZwYc/hqdefault.jpg',
          uploadDate: '2026-05-19',
          duration: 'PT43M',
          publisher: { '@type': 'Organization', name: 'Der ERP Checker', url: 'https://www.youtube.com/@ERPChecker' },
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': software,
        name: 'Handwerkerprogramm',
        alternateName: 'ERP-System für Handwerksbetriebe',
        description:
          'Kostenlose Open-Source-Software für Handwerksbetriebe: Angebote, Rechnungen mit E-Rechnung (ZUGFeRD, XRechnung), Projekte mit Nachkalkulation, Bautagebuch und Zeiterfassung per Handy, gemeinsamer Ordner für Zeichnungen.',
        applicationCategory: 'BusinessApplication',
        applicationSubCategory: 'Handwerkersoftware',
        operatingSystem: 'Windows, Linux (Docker)',
        inLanguage: 'de-DE',
        license: 'https://www.gnu.org/licenses/agpl-3.0.html',
        isAccessibleForFree: true,
        url: home,
        downloadUrl: GITHUB_URL,
        sameAs: [GITHUB_URL],
        ...(release && { softwareVersion: release.version, dateModified: releaseIso, releaseNotes: release.url }),
        image: absoluteUrl('img/teilen-2.jpg'),
        screenshot: absoluteUrl('img/programm/projekt-2880.webp'),
        featureList: [
          'Angebote und Rechnungen',
          'E-Rechnung ZUGFeRD/XRechnung (EN 16931)',
          'Nachkalkulation je Projekt',
          'Bautagebuch mit Fotos vom Handy',
          'Zeiterfassung per Handy, auch ohne Netz',
          'Gemeinsamer Ordner für Excel-, HiCAD- und Tenado-Dateien',
          'Kalender mit Erinnerungen',
          'DATEV-Export für die Lohnabrechnung',
        ],
        author: { '@id': person },
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${home}#quellcode`,
        name: 'Handwerkerprogramm',
        codeRepository: GITHUB_URL,
        programmingLanguage: ['Java', 'TypeScript'],
        license: 'https://www.gnu.org/licenses/agpl-3.0.html',
        author: { '@id': person },
        targetProduct: { '@id': software },
      },
      {
        '@type': 'VideoObject',
        name: 'Rundgang durch die Handy-App des Handwerkerprogramms',
        description: 'Ein Mitarbeiter stempelt in der Handy-App auf ein Projekt. Alle Namen und Zahlen sind Demo-Daten.',
        contentUrl: absoluteUrl('img/programm/rundgang-1170.h264.mp4'),
        thumbnailUrl: absoluteUrl('img/programm/rundgang-1170.webp'),
        uploadDate: '2026-12-28T19:45:00+01:00',
        duration: 'PT22S',
        isPartOf: { '@id': `${home}#webpage` },
      },
      {
        '@type': 'Service',
        name: 'Installation und Einrichtung des Handwerkerprogramms',
        serviceType: 'Installation und Einrichtung von Handwerkersoftware',
        provider: { '@id': person },
        areaServed: [
          { '@type': 'City', name: 'Würzburg' },
          { '@type': 'AdministrativeArea', name: 'Unterfranken' },
          { '@type': 'Country', name: 'Deutschland' },
        ],
        audience: { '@type': 'BusinessAudience', audienceType: 'Handwerksbetriebe, Metallbau, Schlossereien' },
        offers: {
          '@type': 'Offer',
          priceSpecification: { '@type': 'UnitPriceSpecification', price: '80', priceCurrency: 'EUR', unitCode: 'HUR', unitText: 'Stunde' },
        },
      },
      {
        '@type': 'Service',
        name: 'Betreuung und Fernwartung des Handwerkerprogramms',
        serviceType: 'Wartung von Handwerkersoftware im eigenen Betrieb',
        provider: { '@id': person },
        areaServed: { '@type': 'Country', name: 'Deutschland' },
        audience: { '@type': 'BusinessAudience', audienceType: 'Handwerksbetriebe' },
      },
      {
        '@type': 'FAQPage',
        // Für Suchmaschinen ohne geschützte Leerzeichen und Bindestriche, die nur den Zeilenumbruch steuern
        mainEntity: faqs.map((f) => ({ '@type': 'Question', name: klar(f.q), acceptedAnswer: { '@type': 'Answer', text: klar(f.a) } })),
      },
    ],
  };
}
