# Design

## Idee
Auf dieser Seite wird **das Hoftor aus dem Demo-Auftrag „Zaun und Hoftor, Familie Mustermann“** zum **Hauptdarsteller**: Es öffnet sich zum Programm, und wer es breiter zieht, sieht die Kalkulation mitrechnen.

Geliehene Kategorie: **Stahlbau-Manufaktur**. Software, gezeigt wie ein gebautes Werkstück.

## Richtung
Gezogen mit taste-skill: `borrowed-category`, Seed 1201736232, `--keep palette`. Bewusst abgewichen:
- **Hero:** 3D-Tor statt gekipptem Foto-Ausschnitt, weil die Idee ein Tor braucht, das aufgeht.
- **Schrift:** Archivo mit Breiten-Achse statt Anton/Work Sans. Lange deutsche Wörter und Umlaute brauchen eine schmale Schrift mit Luft oben, und die Buchstaben werden mit dem Tor breiter.

## Farbe
Die Seite ist hell, passend zur Oberfläche des Programms (Nutzerwunsch vom 23.12.2026). Weiß, `--ground`, `--ground-2` und zartes Rose tragen die Flächen, auch in Kopf und Fuß. Dunkles Schiefer nur für Schrift, das Tor und kleine Details. Kräftiges Rose als ganze Fläche genau einmal: beim Ziehtor. Sonst nur für die Hauptaktion und kleine Marken. Kein dunkler Modus, keine Farbverläufe auf Flächen, kein Glühen. Werte in `src/styles/tokens.css`.

## Erster Abschnitt
Quer stehen zwei Spalten: links oben die Überschrift in zwei Zeilen, so breit wie die Spalte, links unten ein Satz und direkt darunter beide Knöpfe, rechts das hohe Hoftor. Die Mitte der linken Spalte bleibt leer. Text und Knöpfe stehen knapp über der Bodenlinie, auf der auch das Tor steht, die Kanten sind bündig mit der Kopfzeile. Beim Scrollen rückt das Tor in die Mitte und geht dabei auf. Ein Satz mit höchstens zwei Aussagen, mehr Text gehört in die Abschnitte darunter. Hochkant steht alles untereinander.

Die Startseite nutzt nur das hohe Tor (`FORMATE.hoch`), das breite steht im Schluss, auf der 404-Seite und im Vorschaubild. Die Standbilder `tor-quer.webp` und `tor-hoch.webp` zeigen dasselbe Tor aus zwei Abständen. Ändern sich Torgröße oder Szene, `node scripts-torbild.mjs` laufen lassen und die Prozentwerte in `Hero.astro` übernehmen.

## Schrift
Eine Familie, fünf Größen. Display: Gewicht 750–850, `font-stretch` 62–125 %, Laufweite höchstens −0.03em, Zeilenhöhe mindestens 0.95 (Umlaute). Text: 400/600, 100 % Breite, Zeilenhöhe 1.5. Keine Versalien-Etiketten, keine Schreibmaschinenschrift.

## Form
Ein Radius (4px), Kanten statt Kästen. Trennung durch Tonstufen und Raum, nicht durch Linien oder Schatten.

## Geräte
Laptop und Handy zeigen das Programm (Nutzerwunsch vom 23.12.2026, geht vor das frühere Verbot von Geräterahmen). Gezeichnet in CSS (`src/components/geraete/`): schmaler Rand, Metall, kein Logo und kein Markenname. Sie stehen hinter dem Tor. Weiter unten darf das Handy bei Zeiterfassung und Bautagebuch wiederkommen, der Laptop höchstens noch einmal (vergeben: Abschnitt „Demo“). Andere Abschnitte zeigen die Oberfläche ohne Gerät.

## Aufnahmen aus dem Programm
Nichts nachgebaut (Nutzerwunsch vom 28.12.2026): Alles, was nach Programm aussieht, ist ein Bildschirmfoto oder Film aus der Demo. Einzige Ausnahme ist das Ziehtor mit seiner Rechnung. Aufgenommen wird mit `npm run bilder` und `npm run film` (`scripts/aufnahmen/`, Start der Demo steht in `demo.mjs`), eingebaut mit `Aufnahme.astro`.

- **Scharf:** Jede Ansicht wird je Bildschirmdichte eigens fotografiert, verlustfrei. Filme liegen in mehreren Breiten vor, `video.ts` nimmt die kleinste passende: Browser verkleinern Filme ohne Glättung, ein zu großer Film franst aus. Geräte stehen am Ende ohne Drehung und Verschiebung.
- **Angebote und Rechnungen** immer gespeichert und auf dem fertigen Briefbogen mit Logo und Fußzeile. Das Skript bricht ab, wenn der Bogen fehlt.
- **Filme** sind stumm, laufen nur im Bild, haben „Film anhalten“ und stehen bei reduzierter Bewegung still.

## Bewegung
Ein großer Moment: Das Tor geht auf, dahinter stehen Laptop und Handy und kommen nach vorn. Dazu gestaffelte Eintritte je Abschnitt (60–80 ms), Druckgefühl an jedem Knopf (scale 0.97, 140 ms). Bedienelemente unter 300 ms, `--ease-out`. Nur transform, opacity und clip-path. Bei reduzierter Bewegung steht das Tor offen, die Geräte stehen davor, nichts fährt. Dasselbe gilt ohne JavaScript. Ohne WebGL drehen sich gezeichnete Flügel.

## Handy und Tablet
Eigene Komposition, keine verkleinerte Desktop-Seite. Drei Bereiche: Handy bis 700 px, Tablet 701 bis 1199 px, Desktop ab 1200 px. Feinere Stufen (860, 1000 px) nur dort, wo ein Abschnitt sie braucht.

- **Seite steht seitlich fest.** Nichts darf breiter sein als das Fenster. Zu breite Teile werden dort behoben, wo sie entstehen. `overflow-x: clip` auf `html` ist nur Absicherung, `hidden` ist tabu (bricht `position: sticky`). Unsichtbare Teile mit `display: none` oder `.sr` verstecken, nie nur mit `clip-path`: Sie behalten sonst ihre Breite.
- **Seitwärts wischen** nur bei gleichrangigen Dingen und nur mit `src/components/Wischreihe.astro`: normales Scrollen mit Einrasten, das nächste Feld schaut herein, kein Autoplay. Darunter eine Schiene mit rosa Block, der mit dem Finger läuft, und zwei Knöpfe; oder Knöpfe mit den Namen der Felder darüber. Passen alle Felder nebeneinander, verschwindet die Steuerung. Preis und Anfrageknopf stehen nie nur in einer Wischreihe.
- **Funktionen** liegen bis 1199 px als sechs gleich gebaute Blätter in einer Wischreihe: am Handy Überschrift, Ausschnitt, Text untereinander, am Tablet Text links, Ausschnitt rechts. Am Handy steht jeder Ausschnitt ganz da, überzählige Zeilen werden ausgeblendet statt angeschnitten. Nur das Handybild (`f-anschnitt`) läuft unten hinaus. Am Tablet füllt der Ausschnitt die Höhe des Blatts.
- **Einrichtung** ist eine Treppe: Die Stufen stoßen aneinander, beim Wischen geht es hinauf. Quer am Tablet passen alle vier nebeneinander.
- **Preisbeispiele** bleiben untereinander, damit man die Stäbe vergleichen kann.
- **Ausschnitte statt ganzer Bildschirme:** Ganze PC-Ansichten sind am Handy unlesbar. Stattdessen echte Ausschnitte aus dem Programm, in der Größe aufgenommen, in der sie zu sehen sind.
- **Tor:** Hochkant steht das Handy groß vorn, am Tablet der ganze Laptop dahinter. Der Scrollweg ist auf 175svh gekürzt, ein kräftiger Wisch öffnet das Tor.
- **Schluss:** Am Handy steht der Anfrageknopf in der offenen Einfahrt.
- **Bedienung:** Tippflächen ab 44 px, Fließtext ab 17 px, Nebensachen 15 px. „Anfragen“ bleibt in der Kopfzeile, unter 768 px klappen die Links als Menü auf. Was sich ziehen lässt, bekommt `touch-action: pan-y`, damit die Seite weiter scrollt. In einer Wischreihe fliegt kein Text herein, der Finger bewegt schon genug.

## Formulare
Das Anfrageformular hat fünf Schritte mit je einer Frage oder einem Block, Fortschritt als Text und Balken. Der Kasten ist so hoch wie der längste Schritt, „Weiter“ bleibt an derselben Stelle. Wechsel 220 ms aus der Laufrichtung, bei Tastatur und reduzierter Bewegung nur Überblenden.

Keine Dropdowns von Browser oder Betriebssystem: kein `<select>`, kein `<datalist>`, keine nativen Auswahlmenüs. Vorschlagslisten sind selbst gestaltet (`src/components/anfrage/kombi.ts`): weiße Fläche mit Kante, Einträge ab 44 px, Treffer fett, aktiver Eintrag in zartem Rose.

## Verboten
Native Dropdowns, Überzeile über Überschriften, Nummern 01/02/03, Verläufe, Glas, Karten mit Icon, Haarlinien als Schmuck, dunkle Abschnittsflächen, Emojis, Überschriften über mehr als zwei Zeilen.

## Vorschau beim Teilen
`public/img/teilen-2.jpg` zeigt das offene Hoftor, davor Laptop und Handy, darüber die Überschrift der Startseite. Die Geräte stehen in der Mitte, damit sie auch im quadratischen Ausschnitt zu sehen sind.

## Changelog
- 2026-12-28 (Nutzerwunsch): Alle nachgebauten Ausschnitte durch echte Aufnahmen ersetzt, Handy-Film neu und in passender Größe, der Laptop im Abschnitt „Demo“ zeigt das Angebot auf dem Briefbogen als kurzen Film.
- 2026-12-23: Neue Richtung „Hoftor“, ersetzt das bisherige helle Design komplett.
- 2026-12-23 (Nutzerwunsch): Laptop und Handy stehen hinter dem Tor, Geräterahmen sind nicht mehr verboten.
- 2026-12-23 (Nutzerwunsch): Die ganze Website ist hell. `--steel` und die dunkle Halle entfallen.
- 2026-12-23 (Nutzerwunsch): Eigene Gestaltung für Handy und Tablet mit Wischreihen und Menü. Seitliches Wackeln behoben: Ursache war die nur unsichtbar gemachte Kopfzeile der Preistabelle, bei 320 px auch die Kopfzeile der Seite.
- 2026-12-23 (Nutzerwunsch): Neues Vorschaubild zum Teilen, ersetzt das Bild der alten Website.
- 2026-12-28 (Nutzerwunsch): Abschnitt „Demo“ auf zartem Rose zwischen „Außerdem dabei“ und „Einrichtung“, mit dem zweiten Laptop. Im ersten Abschnitt steht „Demo-Zugang anfordern“ als ruhiger zweiter Knopf neben der Hauptaktion.
- 2026-12-28 (Nutzerwunsch): Erster Abschnitt neu aufgeteilt, zwei Spalten statt Überschrift über die volle Breite. Der Anfrageknopf steht links beim Satz statt allein rechts, der Satz ist halb so lang, das Tor steht hoch rechts und rückt beim Öffnen in die Mitte.
