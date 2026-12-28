// Häufige Fragen. Stehen sichtbar auf der Startseite und als FAQPage in den strukturierten Daten.
import { beispiel, einrichtung, euro } from './vergleich';

export const faqs = [
  {
    q: 'Gibt es kostenlose Handwerkersoftware ohne Abo?',
    a: 'Ja. Das Handwerkerprogramm ist eine Handwerkersoftware mit offenem Quellcode (Lizenz AGPL v3), also ein ERP-System für Handwerksbetriebe, und kostet nichts, auch nicht pro Mitarbeiter. Es deckt den Ablauf von der Anfrage bis zur bezahlten Rechnung ab: Angebote und Rechnungen mit E‑Rechnung nach EN 16931 (ZUGFeRD, XRechnung), Zeiterfassung per Handy auch ohne Netz, Bautagebuch und Nachkalkulation je Projekt. Es läuft auf einem Windows-PC oder Linux-Server in Ihrem Büro, Ihre Daten bleiben also im Betrieb. Entstanden ist es im Metallbaubetrieb meiner Familie mit sechs Mitarbeitern, dort läuft es seit einem Jahr jeden Tag.',
  },
  {
    q: 'Kann ich damit Angebote kalkulieren?',
    a: 'Zum Teil. Ihre Leistungen legen Sie einmal im Leistungskatalog an, mit Einheit und festem Preis, und ziehen sie ins Angebot. Dazu schätzt das Programm die Stunden aus Ihren abgeschlossenen Aufträgen: eine feste Grundzeit plus Zeit je Meter, Quadratmeter oder Stück. Eine Leistung aus einzelnen Artikeln, Zuschnitt und Zeit durchrechnen kann es noch nicht. Nach dem Auftrag zeigt die Nachkalkulation, ob die Rechnung aufgegangen ist.',
  },
  {
    q: 'Eignet es sich als Rechnungsprogramm, zum Beispiel für Elektriker?',
    a: 'Ja. Angebote, Auftragsbestätigungen, Abschlags- und Schlussrechnungen schreiben Sie auf Ihrem Briefpapier, als E-Rechnung nach EN 16931 (ZUGFeRD oder XRechnung). Offene Rechnungen sehen Sie auf einen Blick, Zahlungserinnerung und Mahnungen gehen auf Wunsch von selbst raus. Entstanden ist das Programm im Metallbau, die Abläufe passen aber genauso für Elektro, Schreinerei, Sanitär und Heizung.',
  },
  {
    q: 'Kann ich das Programm vorher testen?',
    a: 'Ja, kostenlos und ohne etwas zu installieren. Über das Anfrageformular fordern Sie einen Demo-Zugang an, ich schalte Ihre E-Mail-Adresse frei. Sie melden sich mit einem Code an, der an diese Adresse kommt, und probieren das Programm am PC und die Zeiterfassung am Handy aus. In der Demo arbeiten Sie mit erfundenen Kunden und Aufträgen. Die Demo gehört 30 Tage lang nur Ihnen, danach wird sie mit Ihren Eingaben gelöscht. Bitte geben Sie trotzdem keine echten Kundendaten ein.',
  },
  {
    q: 'Was kostet das Programm?',
    a: 'Nichts. Das Programm ist Open Source und kostenlos, ohne Abo und ohne Gebühr pro Mitarbeiter. Geld kostet nur die Einrichtung, wenn ich sie für Sie übernehme: 80 € pro Stunde. Bis Stammdaten und Firmenformulare eingerichtet sind, Ihre Mitarbeiter geschult sind und das Programm einsatzbereit ist, dauert es meist 5 Tage, also rund 3.200 €, einmalig und ohne Abo. Anpassungen an Ihren Betrieb mache ich auf Wunsch zum selben Stundensatz. Wenn Sie möchten, betreue ich das Programm auch danach, freiwillig und jederzeit kündbar. Die Anfahrt in der Region Würzburg ist enthalten. Als Kleinunternehmer nach § 19 UStG berechne ich keine Umsatzsteuer.',
  },
  {
    q: 'Ab wann lohnt sich die Einrichtung?',
    a: `Vergleichbare Cloud-Software kostet einen Betrieb mit ${beispiel.leute} Mitarbeitern rund ${euro(beispiel.monat)} im Monat, jedes Jahr wieder. Die Einrichtung zahlen Sie einmal, bei fünf Tagen rund ${euro(einrichtung)}. Nach etwa ${beispiel.monate} Monaten hat sie sich bezahlt gemacht, nach fünf Jahren bleiben rund ${euro(beispiel.gespart)} im Betrieb. Danach fallen keine Lizenzkosten an.`,
  },
  {
    q: 'Warum ist das Programm kostenlos?',
    a: 'Weil mir die Abo-Modelle der Cloud-Anbieter viel zu teuer sind. Dort zahlt ein Betrieb jeden Monat, oft pro Mitarbeiter, und seine Daten liegen beim Anbieter. Das Handwerkerprogramm ist meine Gegenbewegung dazu: Es läuft im eigenen Büro, der Quellcode ist offen, und jeder darf es kostenlos nutzen. Geld verdiene ich nur, wenn ich die Einrichtung oder die Betreuung für Sie übernehme.',
  },
  {
    q: 'Wie lange gibt es das Programm schon?',
    a: 'Seit zwei Jahren. Angefangen habe ich es 2024 als Projekt im Wirtschaftsinformatik-Studium, seitdem arbeite ich laufend daran. Seit einem Jahr läuft es jeden Tag im Metallbaubetrieb meiner Familie, und was dort im Alltag hakt, bessere ich nach.',
  },
  {
    q: 'Wo liegen meine Daten?',
    a: 'Auf einem Rechner in Ihrem Betrieb, zum Beispiel einem Büro-PC. Ihre Daten liegen nicht bei einem Software-Anbieter. Jede Nacht sichert das Programm alles auf eine externe Festplatte und in Ihr OneDrive mit Geschäftskonto. Nur wenn Sie die freiwilligen KI-Funktionen einschalten, gehen Belege und Texte zum Auslesen an Google.',
  },
  {
    q: 'Kann ich meine Daten aus dem alten Programm mitnehmen?',
    a: 'Ja. Kunden, Lieferanten, Artikel und weitere Stammdaten übernehme ich innerhalb einer Woche aus Ihrem bisherigen Programm. Am einfachsten ist der Umstieg zum Jahresanfang, weil Arbeitszeiten und Urlaubskonten dann frisch starten. Unterm Jahr geht es auch, braucht aber etwas mehr Abstimmung.',
  },
  {
    q: 'Was ist, wenn Sie einmal keine Zeit mehr haben?',
    a: 'Das Programm läuft auf Ihrem Rechner weiter, auch ohne mich. Der Quellcode ist öffentlich, und Ihre Daten liegen in einer gewöhnlichen Datenbank in Ihrem Betrieb. Jeder IT-Dienstleister kann die Betreuung übernehmen.',
  },
  {
    q: 'Kümmern Sie sich auch nach der Einrichtung?',
    a: 'Wenn Sie möchten, ja. Über einen gesicherten Fernzugang, den Sie freigeben und jederzeit wieder entziehen können, prüfe ich Updates und Sicherungen, helfe bei Fragen und richte neue Mitarbeiter ein. Ihre Daten bleiben dabei auf Ihrem Rechner im Büro. Die Betreuung ist freiwillig und jederzeit kündbar. Abgerechnet wird nach Aufwand oder als feste Monatspauschale nach Absprache.',
  },
  {
    q: 'Für welche Gewerke passt es?',
    a: 'Gebaut wurde es im Metallbau, es passt aber zu den meisten Gewerken: Schlosserei, Schreinerei, Elektro, Sanitär und Heizung. Die Abläufe von der Anfrage bis zur Schlussrechnung sind fast überall gleich. Was bei Ihnen anders läuft, klären wir vorher.',
  },
  {
    q: 'Unterstützt das Programm die EN 1090?',
    a: 'Zum Teil. Werkstoffzeugnisse Ihrer Lieferanten (3.1, 3.2 und 2.2 nach EN 10204) erkennt das Programm mit Werkstoff und Charge und hängt sie an den Lieferschein. Jedes Projekt hat einen eigenen Ordner für die 1090-Dokumentation. Weitere Bausteine sind in Planung, Ihre Anmerkungen dazu sind ausdrücklich erwünscht.',
  },
  {
    q: 'Auf welchem Rechner läuft es?',
    a: 'Auf einem Windows-PC oder Linux-Server, der im Büro läuft. Auf Wunsch bringe ich einen kleinen Rechner mit, der fertig eingerichtet ist und nur das Programm macht. Gearbeitet wird im Browser, also an jedem Rechner im Betrieb. Die Handy-App läuft im Browser von iPhone und Android.',
  },
  {
    q: 'Kann das Programm E-Rechnungen?',
    a: 'Ja. Rechnungen gehen als ZUGFeRD oder XRechnung nach EN 16931 raus, und E-Rechnungen von Lieferanten werden automatisch eingelesen.',
  },
  {
    q: 'Brauche ich dafür KI?',
    a: 'Nein. Die KI-Funktionen sind freiwillig und ohne Schlüssel komplett aus. E-Rechnungen von Lieferanten lesen sich dann weiter von selbst ein, normale PDF-Rechnungen tragen Sie von Hand ein.',
  },
  {
    q: 'Kann ich es auch selbst installieren?',
    a: 'Ja. Die Schritt-für-Schritt-Anleitung liegt auf GitHub. Unter Windows startet die Einrichtung per Doppelklick und installiert fehlende Teile mit. Sicherung und Handy-Zugang richten Sie danach nach Checkliste ein. Etwas PC-Erfahrung sollten Sie mitbringen.',
  },
];
