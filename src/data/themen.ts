// Texte der Unterseiten fürs Metallbau-Handwerk. Jede Aussage muss das Programm heute schon können.
// Was es nicht kann, steht offen unter „grenzen“.

export interface Thema {
  pfad: string;
  /** Kurzer Name für Links */
  name: string;
  title: string;
  description: string;
  h1: string;
  einleitung: string;
  abschnitte: { titel: string; text: string; punkte?: string[] }[];
  grenzen: string[];
  fragen: { q: string; a: string }[];
}

const keineKalkulation =
  'Eine Leistung aus einzelnen Artikeln, Zuschnitt und Arbeitszeit durchrechnen. Im Leistungskatalog steht je Leistung ein fester Preis, den Sie selbst festlegen.';

export const metallbau: Thema = {
  pfad: 'metallbau-software/',
  name: 'Software für Metallbau',
  title: 'Software für Metallbau und Schlosserei, kostenlos',
  description:
    'Kostenlose Software für Metallbauer und Schlossereien: Angebote, E-Rechnungen, Zeiterfassung, Bautagebuch, Zeichnungen und Werkstoffzeugnisse. Vom Metallbaumeister.',
  h1: 'Software für Metallbau und Schlosserei',
  einleitung:
    'Ich bin Metallbaumeister und habe das Handwerkerprogramm für den Betrieb meiner Familie gebaut. Dort läuft es seit einem Jahr jeden Tag, mit sechs Mitarbeitern in Büro, Werkstatt und Montage.',
  abschnitte: [
    {
      titel: 'Ein Auftrag, eine Akte',
      text: 'Ob Geländer, Treppe oder Hoftor: Alles zu einem Auftrag liegt im selben Projekt. Fotos vom Aufmaß, Notizen von der Baustelle, E-Mails, Angebot und Rechnung finden Sie an einer Stelle.',
      punkte: [
        'Bautagebuch mit Fotos direkt vom Handy',
        'Baustellenblatt mit Karopapier für Skizzen und Maße zum Ausdrucken',
        'Eigene Ordner für Pläne, Bilder und die 1090-Dokumentation',
      ],
    },
    {
      titel: 'Zeichnungen aus HiCAD und Tenado',
      text: 'Zeichnungen und Excel-Listen liegen in einem gemeinsamen Ordner im Büro. Aus dem Projekt öffnen Sie jede Datei mit einem Klick im passenden Programm und arbeiten direkt darin weiter.',
    },
    {
      titel: 'Sehen, was am Auftrag hängen bleibt',
      text: 'Ihre Leute stempeln auf Fertigung, Montage oder Planung. Dazu kommen Material aus dem Lager und die Rechnungen Ihrer Lieferanten. Das Projekt zeigt laufend, was nach Arbeit und Material übrig bleibt.',
    },
    {
      titel: 'Werkstoffzeugnisse und EN 1090',
      text: 'Werkstoffzeugnisse 3.1, 3.2 und 2.2 nach EN 10204 erkennt das Programm im Postfach, mit Werkstoff und Charge, und hängt sie an den Lieferschein. Dafür brauchen Sie die freiwilligen KI-Funktionen. Später finden Sie ein Zeugnis über die Charge oder den Werkstoff wieder, zum Beispiel S235JR.',
    },
  ],
  grenzen: [
    keineKalkulation,
    'Die EN 1090 vollständig abdecken. Zeugnisse und Ablage sind da, weitere Nachweise sind in Planung.',
    'Einen Lagerbestand führen. Material aus dem Lager zählt nur als Kosten beim Auftrag.',
  ],
  fragen: [
    {
      q: 'Was kostet die Software für einen Metallbaubetrieb?',
      a: 'Das Programm kostet nichts, auch nicht pro Mitarbeiter. Der Quellcode ist offen. Geld kostet nur die Einrichtung, wenn ich sie für Sie übernehme: 80 € pro Stunde, meist rund 5 Tage.',
    },
    {
      q: 'Kann ich damit ein Geländer oder ein Tor kalkulieren?',
      a: 'Noch nicht aus einzelnen Artikeln. Das Programm schätzt aus Ihren abgeschlossenen Aufträgen, wie viele Stunden eine Leistung bei dieser Menge braucht. Den Preis legen Sie selbst fest. Ihre Excel-Kalkulation können Sie beim Projekt ablegen und von dort öffnen.',
    },
    {
      q: 'Muss ich dafür mein CAD-Programm wechseln?',
      a: 'Nein. Sie zeichnen weiter wie gewohnt, zum Beispiel in HiCAD oder Tenado. Das Handwerkerprogramm legt die Dateien beim Projekt ab und öffnet sie im passenden Programm.',
    },
  ],
};

export const rechnung: Thema = {
  pfad: 'rechnungsprogramm-metallbau/',
  name: 'Rechnungen im Metallbau',
  title: 'Rechnungsprogramm für Metallbau mit E-Rechnung',
  description:
    'Kostenloses Rechnungsprogramm für Metallbauer: Abschlags-, Teil- und Schlussrechnung, E-Rechnung als ZUGFeRD oder XRechnung, § 13b und GAEB-Import. Ohne Abo.',
  h1: 'Rechnungsprogramm für Metallbauer',
  einleitung:
    'Im Metallbau reicht eine einfache Rechnung oft nicht. Da gibt es Abschläge bei Auftragsbeginn, Nachträge und Baufirmen als Kunden. Das Handwerkerprogramm rechnet das vom Angebot bis zur Schlussrechnung mit.',
  abschnitte: [
    {
      titel: 'Abschlag, Teilrechnung, Schlussrechnung',
      text: 'Aus dem Angebot wird die Auftragsbestätigung und daraus die Rechnung, ohne dass Sie etwas abtippen. In der Schlussrechnung zieht das Programm alle bisherigen Rechnungen von selbst ab.',
      punkte: [
        'Abschlag als fester Betrag oder in Prozent, zum Beispiel 30 % bei Auftragsbeginn',
        'Teilrechnung über einzelne fertige Leistungen',
        'Auf der Rechnung steht, was schon abgerechnet und was noch offen ist',
      ],
    },
    {
      titel: 'E-Rechnung ohne Zusatzprogramm',
      text: 'Rechnungen gehen als ZUGFeRD oder XRechnung nach EN 16931 raus, auf Ihrem Briefpapier. E-Rechnungen Ihrer Lieferanten liest das Programm ein. Kommt nur eine XML-Datei, macht es daraus ein lesbares PDF.',
    },
    {
      titel: 'Arbeiten für Baufirmen nach § 13b',
      text: 'Bei Bauleistungen für einen anderen Baubetrieb legen Sie im Dokument einen Schalter um. Die Umsatzsteuer fällt weg, und der nötige Satz zur Steuerschuldnerschaft steht auf dem PDF und in der E-Rechnung. Ob § 13b bei einem Auftrag gilt, klären Sie im Zweifel mit Ihrem Steuerberater.',
    },
    {
      titel: 'Ausschreibungen und offene Rechnungen',
      text: 'Leistungsverzeichnisse lesen Sie als GAEB-Datei ein. Nach dem Versand sehen Sie, welche Rechnung noch offen ist und seit wann. Zahlungserinnerung, 1. und 2. Mahnung verschickt das Programm auf Wunsch von selbst.',
    },
  ],
  grenzen: [
    keineKalkulation,
    'Mit dem Bankkonto abgleichen. Bezahlte Rechnungen haken Sie von Hand ab.',
    'Teilzahlungen und Skonto bei Kundenrechnungen verbuchen. Eine Rechnung ist offen oder bezahlt.',
  ],
  fragen: [
    {
      q: 'Ist das Rechnungsprogramm wirklich kostenlos?',
      a: 'Ja, ohne Abo und ohne Begrenzung bei der Zahl der Rechnungen oder Mitarbeiter. Der Quellcode ist offen. Wenn ich die Einrichtung für Sie übernehme, kostet das 80 € pro Stunde.',
    },
    {
      q: 'Kann ich eine verschickte Rechnung noch ändern?',
      a: 'Nein. Sobald eine Rechnung gedruckt, als PDF gespeichert oder verschickt ist, ist sie gebucht und gesperrt. Stimmt etwas nicht, stornieren Sie die Rechnung oder schreiben eine Gutschrift.',
    },
    {
      q: 'Kann ich Material direkt in die Rechnung übernehmen?',
      a: 'Ja, als eigene Position aus Ihrem Artikelstamm. Ist ein Lieferanten-Shop angebunden, übernehmen Sie auch den Warenkorb mit Einkaufspreis und Ihrem Aufschlag.',
    },
  ],
};

export const zeiterfassung: Thema = {
  pfad: 'zeiterfassung-metallbau/',
  name: 'Zeiterfassung im Metallbau',
  title: 'Zeiterfassung für Metallbau: Werkstatt und Montage',
  description:
    'Kostenlose Zeiterfassung für Metallbauer: per Handy auf Projekt und Tätigkeit stempeln, auch ohne Netz. Mit Stundenkonto, Urlaub und DATEV-Export für den Lohn.',
  h1: 'Zeiterfassung für Werkstatt und Montage',
  einleitung:
    'Morgens am Geländer schweißen, mittags auf Montage: Im Metallbau wechselt die Arbeit oft mehrmals am Tag. Ihre Leute stempeln am Handy um, und die Stunden landen beim richtigen Auftrag.',
  abschnitte: [
    {
      titel: 'Stempeln in drei Schritten',
      text: 'Projekt wählen, Kategorie und Tätigkeit antippen, starten. Wer zu einem anderen Auftrag geht, wechselt einfach, ohne vorher auszustempeln.',
      punkte: [
        'Läuft im Browser auf iPhone und Android',
        'Anmeldung einmal per QR-Code',
        'Ohne Empfang speichert das Handy und überträgt später',
      ],
    },
    {
      titel: 'Wissen, wie lange ein Meter Geländer dauert',
      text: 'Aus abgeschlossenen Aufträgen rechnet das Programm je Kategorie eine feste Grundzeit und die Zeit je Meter, Quadratmeter oder Stück aus. Beim nächsten Angebot sehen Sie die geschätzten Stunden und auf wie vielen Aufträgen sie beruhen.',
    },
    {
      titel: 'Stunden sofort beim Auftrag',
      text: 'Jede gebuchte Stunde zählt mit dem Stundensatz der Tätigkeit zu den Kosten des Projekts. So merken Sie während der Arbeit, wenn ein Auftrag länger dauert als gedacht, und nicht erst bei der Rechnung.',
    },
    {
      titel: 'Urlaub, Stundenkonto und Lohn',
      text: 'Soll und Ist, Überstunden, Resturlaub und Krankheit stehen für jeden Mitarbeiter bereit. Urlaub beantragen Ihre Leute am Handy. Am Monatsende schließen Sie den Monat ab und geben die Stunden als DATEV-Datei (LODAS) an die Lohnabrechnung.',
    },
  ],
  grenzen: [
    'Aus dem Nichts schätzen. Für brauchbare Richtzeiten braucht es erst einige abgeschlossene Aufträge mit Stunden und Mengen.',
    'Buchungen am Handy nachträglich ändern. Korrekturen macht das Büro, damit nichts unbemerkt verschwindet.',
    'Die Lohnabrechnung selbst. Das Programm liefert die Stunden, abgerechnet wird wie bisher.',
  ],
  fragen: [
    {
      q: 'Was kostet die Zeiterfassung pro Mitarbeiter?',
      a: 'Nichts. Es gibt kein Abo und keine Gebühr pro Mitarbeiter. Geld kostet nur die Einrichtung, wenn ich sie für Sie übernehme.',
    },
    {
      q: 'Funktioniert das Stempeln auch im Keller oder auf dem Rohbau?',
      a: 'Ja. Ohne Netz speichert das Handy die Zeiten und gleicht sie ab, sobald wieder Empfang da ist.',
    },
    {
      q: 'Was ist, wenn jemand das Ausstempeln vergisst?',
      a: 'Das Programm beendet die Buchung spätestens zum eingestellten Feierabend und meldet sie im Büro. Dort prüfen und korrigieren Sie die Zeit.',
    },
  ],
};

export const themen = [metallbau, rechnung, zeiterfassung];
