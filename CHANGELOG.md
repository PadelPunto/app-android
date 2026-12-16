# Changelog – Padel Punto Panel

Was erledigt ist, neueste Einträge oben. Offenes steht auf dem Board der Zentrale.

### Bluetooth sicherer, Arena nach dem Match (2026-11-21, vom PC über Bluetooth auf dem Tablet geprüft)

- **Bluetooth-Eingaben werden geprüft:** Nur lesbare Nachrichten der gekoppelten Uhr erreichen die
  Seite. Unlesbarer Text kommt nicht mehr an der Schlüsselprüfung vorbei, die Seite bekommt die
  Nachricht schon ausgewertet, und die Sätze werden ohne HTML gezeichnet. Hält Panel Bluetooth an,
  gilt wieder der gespeicherte Code, und die Seite erfährt, dass die Uhr weg ist
- **Arena nach dem Match:** Neben „ENDE“ steht kein „LIVE“ mehr, das Punkte-Feld zeigt die
  gewonnenen Sätze

### README-Bilder neu (2026-11-17, auf dem Tablet aufgenommen)

- Alle Bilder der README neu vom Tablet: neues Logo, englische Texte, Code PPP-7394. Dasselbe
  Arena-Bild steht auf der Startseite der Organisation

### Drei Fehler vom Test am Tablet (2026-11-17, auf dem Tablet geprüft)

- **Bluetooth-Name kommt wirklich zurück:** Bisher nur, wenn Android die App ordentlich beendete,
  also praktisch nie: Wegwischen beendet sie ohne Bescheid, „Zurück“ schickt sie unter Android 12
  nur in den Hintergrund. Jetzt gibt Panel den Namen ab, sobald es nicht mehr auf dem Bildschirm
  ist (Home, Zurück, App-Übersicht, Wegwischen), und nimmt beim Zurückkommen wieder `PPP-<code>`
  mit demselben Code; eine gekoppelte Uhr verbindet sich von selbst wieder
- **Arena:** Die Spalte „TEAM“ ist übersetzt (EQUIPO, SQUADRA, ÉQUIPE)
- **Koppel-Hinweis:** sagte noch „den Ball antippen“; jetzt Optionen › „Panel koppeln“, dann
  „Koppeln“, in allen fünf Sprachen. Ein Test prüft, dass er denselben Knopf nennt wie die
  Startseite

### Logo wie das echte (2026-11-17, auf dem Tablet angesehen)

- **Logo neu gezeichnet:** `designs/logo.svg` (Startseite, Arena, Court) zeigte einen ovalen,
  eher tennisartigen Schläger und einen Ball, dessen Nähte über den Rand hinausstanden. Es hat
  jetzt genau die Formen aus `Uhr/tools/logo.py`: rautenförmiger Padel-Schläger mit zwei
  Öffnungen am Herz, ein Griffband, der Ball mit gebogenen Nähten wie auf der Uhr

### Koppeln mit Antwort an die Uhr (2026-11-12, getestet nur auf der Uhr-Seite, noch nicht am Tablet)

- **„Passt“ erreicht die Uhr:** Nach „Passt“ heißt das Tablet 30 Sekunden lang `PPP-4711=27`
  (27 = die Prüfzahl). Erst wenn die Uhr das sieht, merkt sie sich das Tablet. Vorher hielt sich
  die Uhr schon für gekoppelt, auch wenn am Tablet niemand „Passt“ getippt hatte. „Nein“ am
  Tablet (Fenster wieder offen, `+`) oder keine Antwort: die Uhr ist nicht gekoppelt
- Die Suche nach anderen Tablets mit gleichem Code erkennt auch Namen mit `=27`
- **Startseite, Schritt 1:** Gekoppelt wird auf der Uhr jetzt über Optionen › „Panel koppeln“
  (nicht mehr über den Ball im Logo); der Hinweis sagt das in allen fünf Sprachen

### Aufgeräumt (2026-11-10, in Chromium angesehen, noch nicht auf dem Tablet)

- **Arena, drei Sätze:** Nach einem Match mit drittem Satz oder Match-Tiebreak („4 7 10“) stieß
  die Satzspalte an das Spiele-Feld. Ab drei Sätzen ist die Spalte breiter und die Ziffern kleiner
- **Court, langer Hinweis:** Ein Hinweis, der breiter ist als der Platz zwischen den Teamnamen
  (französisch „Changement de côté“), bekommt kleinere Buchstaben
- **Test-Einstieg nur noch im Debug-Build:** `--es page designs/…` beim Start öffnet in der
  Release-App keine andere Seite mehr
- `__pycache__/` steht in der `.gitignore`

### Fünf Sprachen und Tests (2026-11-10, noch nicht auf dem Tablet geprüft)

- **Deutsch, Englisch, Spanisch, Italienisch, Französisch:** Die Anzeige, das Koppeln, die
  Startseite und die Statuszeile folgen der Sprache des Tablets (jede andere Sprache: Englisch).
  Die Padel-Wörter sind die der Uhr. Texte der Seite in `designs/panel.js` (`TEXTS`), die der
  Statuszeile in `res/values*/strings.xml`. Mit `?lang=fr` in der Adresse lässt sich eine Sprache
  im Browser ansehen. Auf der Uhr nennt der Koppel-Text jetzt das Wort des Tablets in der
  jeweiligen Sprache („Yes“, „Sí“, „Sì“, „Oui“; deutsch weiter „Passt“). In Chromium in
  Französisch und Spanisch angesehen (beide Designs, Startseite, Koppeln)
- **Tests für die Anzeige-Seite:** `node --test test/` prüft Sprachen (gleiche Schlüssel, jeder
  benutzte Text vorhanden) und was aus den Nachrichten der Uhr wird (Hinweise, Spiel-, Satz- und
  Matchball, Seitenwechsel, Ende). In Padel Punto spielt `test/app/tablet.test.mjs` ganze Matches
  nach allen Regeln auf der simulierten Uhr und vergleicht Spiel-, Satz- und Matchball des Tablets
  mit der Zählung der Uhr: kein Unterschied gefunden

### Bluetooth-Name und „Nein“ auf der Uhr (2026-11-10, noch nicht auf den Geräten geprüft)

- **Bluetooth-Name kommt zurück:** Die App merkt sich, wie das Gerät vorher hieß, und setzt den
  Namen beim Schließen wieder (solange sie offen ist, heißt es weiter „PPP-…“). Wichtig für ein
  Handy, das sonst auch im Auto „PPP-…“ hieße. Beendet Android die App hart, bleibt „PPP-…“ bis
  zum nächsten normalen Schließen
- **„Nein“ auch auf der Uhr:** Die Uhr merkte sich das Tablet schon beim Senden der Prüfzahl,
  auch wenn am Tablet „Nein“ getippt wurde. Jetzt hat ihr Zahlen-Bildschirm „Nein“ und „OK“;
  „Nein“ vergisst das Tablet wieder (Padel Punto 2.0.0, `PROTOCOL.md` ergänzt)
- **Suche mit längeren Pausen:** Fehlt das Tablet, sucht die Uhr nach 2, 5, 10, 15 und 30 s, dann
  nur noch einmal pro Minute statt alle 15 s (Akku der Uhr)

### Uhr getrennt (2026-11-01 abends, Bip 6 + Galaxy Tab A7)

- [x] **Bug: App auf der Uhr ganz geschlossen, Zeit am Tablet lief weiter:** Bleibt die Uhr
      mitten im Match 15 s weg (Zurück-Taste, Akku leer, außer Reichweite), bleibt die Zeit beim
      Moment der Trennung stehen, Hinweis „Uhr getrennt“, nach 3 Minuten die Startseite. Kurze
      Abbrüche merkt man nicht; kommt die Uhr zurück („Weiter“), läuft das Match mit ihrer Zeit
      weiter. Geprüft mit eingespieltem Stand und mit echter Uhr

### In Padel Punto übernommen (2026-11-01 abends, Bip 6 + Galaxy Tab A7)

- [x] **Einbau in Padel Punto:** Die Testversion „PP Test“ (Zweig `panel`, App-ID 1132341) ist in
      Padel Punto `main` übernommen, mit normaler App-ID, Name und Icon. Kommt als Padel Punto
      2.0.0. Worktree `PadelPunto-Test` und Zweig `panel` gelöscht
- [x] **Mit echter Uhr und echter App geprüft:** Koppeln mit Vergleichszahl, Seitenwechsel
      (auch zusammen mit Spiel- oder Satzende) und Matchende kommen richtig an

### Großer Test (2026-11-01, Tablet mit simulierter Uhr und PC als Uhr)

- [x] **Ein ganzes Match simuliert:** 219 echte Nachrichten der Uhr (alle Modi: Vorteil,
      Golden Point, Star Point, Best of 1/3, Tiebreak, Match-Tiebreak, Rückgängig über Spiel- und
      Satzende, Verlassen/Weiter, Abbruch und Wiederverbinden) in beiden Designs: Punkte, Spiele,
      Aufschlag und Namen stimmen überall mit der Uhr
- [x] **Bug: Seitenwechsel fehlte nach ungeraden Spielen:** fiel er mit einem Spiel- oder
      Satzende zusammen, kam nur „game“/„set“ an. Jetzt schickt die Uhr dazu `sw: 1`
- [x] **Bug: Nach Bluetooth aus/an hieß das Tablet „Galaxy Tab A7“:** die Uhr fand es nicht
      mehr. Jetzt setzt das Tablet seinen Namen „PPP-…“ erneut. Geprüft mit dem PC als Uhr
- [x] **Bug: Absturz auf Android 8–10** beim Ausblenden der Leisten (Lint), behoben
- [x] **Court:** Hinweis verdeckte „SATZ“, nach dem Match zeigt die Mitte die gewonnenen Sätze
- [x] **Abgebrochenes Match** zeigt „ENDE“ statt „SATZ 1“, ohne Aufschlag
- [x] **Kaputte Nachrichten** werden verworfen statt „undefined“ anzuzeigen
- [x] **Koppeln abbrechen:** „Abbrechen“ im Koppelfenster, auch während der Suche
- [x] **Bluetooth echt geprüft (PC als Uhr):** fremde Kennung verworfen, Koppeln ohne Fenster
      abgelehnt, Koppeln mit „Nein“ und „Passt“, zweite Uhr während der Frage ignoriert, Umlaute
      über mehrere Pakete, schnelle Nachrichten, doppelter Code (zweites „Tablet“ vom PC)
- [x] **Reichweite:** mit der Uhr durchs Haus gelaufen, 2 Stockwerke, keine Abbrüche
- [x] **Andere Bildschirmgrößen:** Alle Größen hängen an einer Einheit `--u = min(1vh, 0.6vw)`:
      auf dem Tablet (5:3) und breiteren Bildschirmen (Handys, Fernseher) wie bisher, auf
      schmaleren (4:3, iPad) wird alles passend kleiner. Vorher ragte dort die „40“ in Court
      über den Rand und in Arena klebte der Name an den Sätzen. Court füllt bei 4:3 jetzt auch
      die Höhe. Geprüft im WebView des Tablets mit 7 Größen (Handy 16:9, 19,5:9, 20:9, Tablet
      5:3, 4:3, 16:10, Fernseher); auf dem Tablet selbst pixelgleich wie vorher
- [x] **Satzball und Matchball** statt immer „Spielball“, auch im Tiebreak und Match-Tiebreak
      (dort statt „Tiebreak“). Geprüft mit allen 219 Nachrichten
- [x] **README:** Court-Bild neu aufgenommen

### Sicherer koppeln (2026-11-01)

- [x] **Schöne README für GitHub:** Banner wie bei Padel Punto (Tablet und Uhr mit demselben
      Match), beide Designs, Startseite und Vergleichszahl im Tablet-Rahmen, „So funktioniert's“,
      Datenschutz, Bauen. Bilder sind echte Tablet-Screenshots, gezeichnet von
      `tools/readme_art.py`. Nebenbei: Schriftzug im Court-Design stieß an die Ränder, behoben
- [x] **Lizenz GPL-3.0** (wie Padel Punto), `pairing` nach `main` übernommen und gepusht
- [x] **Bug: Beim Beenden eines Matches läuft oben die Zeit weiter:** „Beenden“ und „Verlassen“
      schickten dem Tablet nichts. Jetzt schickt die Uhr vorher eine letzte Nachricht (wartet
      dafür höchstens 1,5 s, ohne Tablet gar nicht). Das Tablet hält die Zeit an und zeigt
      „Match beendet“ bzw. „Unterbrochen“; nach „Weiter“ auf der Uhr läuft es weiter. Geprüft:
      Tests auf der Uhr, Tablet mit eingespielter Nachricht
- [x] **Datenschutz:** `PRIVACY.md` von Padel Punto (Zweig `panel`) erklärt jetzt, was an das
      gekoppelte Tablet geht (Spielstand, Teamnamen, Dauer, Kennung der Uhr) und dass nichts ins
      Internet geht. `app.json` braucht keine Bluetooth-Berechtigung, Koppeln und Senden laufen
      ohne
- [x] **Nach dem Match zurück zur Startseite:** Das Ergebnis bleibt 3 Minuten stehen, dann kommt
      von selbst die Startseite. Jederzeit geht es auch über „Startseite“ in der Leiste unten.
      Ein beendetes Match bleibt danach weg, auch beim Designwechsel; „Rückgängig“ auf der Uhr
      holt es zurück. Geprüft auf dem Tablet mit einem eingespielten Matchende
- [x] **Entkoppeln mit echter Uhr:** geht
- [x] **Koppeln mit Vergleichszahl mit echter Uhr:** Bip 6 und Tablet zeigten dieselbe Zahl,
      nach „Passt“ gekoppelt
- [x] **Entkoppeln am Tablet:** in der Leiste unten (antippen) „Entkoppeln“, nur wenn eine Uhr
      gekoppelt ist. Fragt einmal nach („Wirklich entkoppeln?“, rot, 3 Sekunden), dann vergisst
      das Tablet die Uhr und nimmt keine Spielstände mehr von ihr an
- [x] **Bug: Zahl auf der Uhr, aber nichts auf dem Tablet:** Auf dem Tablet liefen zwei
      Instanzen der App (einmal per adb, einmal übers Symbol gestartet), jede mit eigenem
      Bluetooth-Dienst. Die Uhr schrieb an die versteckte ohne Koppelfenster. Jetzt läuft die App
      immer nur einmal. Geprüft: nach beiden Startwegen nur eine Instanz
- [x] **Nach dem Koppeln zurück zum Start:** „OK“ unter der Vergleichszahl führt auf der Uhr
      zurück zum Startbildschirm (Ball mit Code)
- [x] **Vergleichszahl bei jedem Koppeln:** Die Uhr würfelt eine Zahl (10–99), zeigt sie groß und
      schickt sie mit. Das Tablet zeigt die Zahl mit „Passt“ und „Nein“, gespeichert wird die Uhr
      erst nach „Passt“. So fällt auf, wenn sich eine fremde Uhr dazwischenmogelt
- [x] **Kein doppelter Tablet-Code:** „Uhr koppeln“ sucht erst 2,5 s nach anderen Tablets. Hat
      eines denselben Code, nimmt dieses Tablet einen neuen (behalten erst nach dem Koppeln)

### Spielstand und Designs (2026-11-01, Bip 6 + Galaxy Tab A7)

- [x] **Startseite moderner, leichter zu verstehen:** links Logo, „Padel Punto Panel“ und der
      Code, rechts drei Schritte als Karten: 1 Uhr koppeln, 2 Match starten, 3 Spielen. Der
      aktuelle Schritt leuchtet grün, erledigte bekommen einen Haken. Der Knopf „Uhr koppeln“
      steht nur da, solange keine Uhr gekoppelt ist. Geprüft auf dem Tablet: ohne Kopplung und
      gekoppelt
- [x] **Bug: „LIVE“ und „SATZ 1“ wackeln oben in Arena, wenn sich die Zeit ändert:** Ziffern
      jetzt gleich breit, das Zeitfeld fest so breit, dass auch „1:00:01“ passt. Geprüft auf dem
      Tablet: 59:59 → 1:00:01, nichts verschiebt sich
- [x] **Startseite für Padel Punto Panel:** Logo, „Padel Punto Panel“ und darunter, was als
      Nächstes zu tun ist: keine Uhr gekoppelt („Uhr koppeln“-Knopf und Anleitung), Uhr gekoppelt
      („Auf der Uhr ein Match starten“) oder verbunden („Gleich geht’s los …“). Der Code des
      Tablets steht unten. Sie verschwindet mit der ersten Nachricht der Uhr. In beiden Designs
      steht jetzt „Padel Punto Panel“ statt „Padel Punto“

- [x] **Spielstand senden:** PP Test verbindet sich beim Matchstart mit dem gekoppelten Tablet und
      schickt bei jeder Änderung den ganzen Stand nach `PROTOCOL.md`, mit der Kennung der Uhr
      (`k`). Bricht die Verbindung ab, sucht die Uhr still neu, gezählt wird immer weiter. Im
      Match zeigt ein kleines Board rechts neben der Uhrzeit die Verbindung (grün verbunden, grau
      sucht). Getestet: Zeichen wird grün, Punkte kommen an
- [x] **Tablet nimmt nur die gekoppelte Uhr:** Nachrichten ohne die gespeicherte Kennung werden
      verworfen
- [x] **Zwei Designs zur Wahl: Arena und Court:** beide zeigen die echten Daten der Uhr
      (gemeinsam `designs/panel.js`). Gewählt wird auf dem Tablet: antippen, dann „Design: …“ in
      der Leiste unten; das Tablet merkt sich die Wahl. Mit `?demo` laufen die Designs im Browser
      mit Demo-Daten. Getestet: Punkte kommen an, Designwechsel geht

### Koppeln (2026-11-01, Bip 6 + Galaxy Tab A7)

- [x] **Nur mit dem eigenen Tablet verbinden:** Das Tablet hat einen festen Code (hier 3180) und
      heißt per Bluetooth „PPP-3180“, der Code steht unten links. „Uhr koppeln“ öffnet ein
      Fenster von 60 Sekunden (Name dann „PPP-3180+“, Code groß mit Countdown). Auf der Uhr in
      PP Test den Ball im Logo antippen, dann „Koppeln“: Die Uhr nimmt das Tablet im
      Koppelmodus, schickt ihre Kennung und merkt sich den Code. Das Tablet speichert Kennung und
      Name („Gekoppelt: Bip 6“). Zepp-OS-Apps können nur suchen und verbinden, deshalb geht die
      Verbindung immer von der Uhr aus. Ablauf in `PROTOCOL.md`
- [x] **Tablet-Knopf auf der Uhr:** der Ball im Logo. Ohne Kopplung Board als Umriss im Ball,
      gekoppelt ausgefüllt mit Ring und dem Code darunter
- [x] **Was die Uhr schickt** (entschieden 2026-11-01, festgeschrieben in `PROTOCOL.md`): bei
      jeder Änderung den ganzen Stand als ein JSON, dazu das Ereignis für die Animation. Hinweise
      als Kennung, das Tablet übersetzt selbst. Keine eigenen Namen gesetzt: „TEAM 1 / TEAM 2“.
      Nicht schicken: Puls, Aufschlagseite, Einstellungen. Später: Training, Platzzeit
- [x] **Uhrzeit am Tablet stimmt nicht:** stellt sich jetzt über die Internetverbindung per USB
      (Gnirehtet, siehe `Tablet.md`)

### Bluetooth-Test (2026-11-01, Bip 6)

- [x] **Uhr schickt, Tablet zeigt an:** 0:0 → 15:0 → 15:15 kamen an, das Tablet zeigt
      „Verbunden mit D8:80:3C:FD:DE:5B“
- [x] **Die Uhr bleibt dabei mit dem Handy verbunden**
- [x] **Geschwindigkeit:** kommt sofort an
- [x] **Wiederverbinden:** Tablet-App zu und wieder auf, auf der Uhr SUCHEN und SENDEN, geht
- [x] **Lange Nachrichten:** 20, 50, 100, 150, 200 und 300 Zeichen kamen vollständig an
      (Knopf LANG in BLE-Test). Die Uhr handelt kein größeres MTU aus (bleibt bei 20 Byte pro
      Paket), teilt lange Nachrichten aber selbst auf („Prepared Write“), das Tablet setzt sie
      zusammen
- [x] **Absturz der Uhr behoben:** `mstStartScan` nur mit dem Rückruf aufrufen. Mit Filter und
      Zeitangabe startete die Bip 6 neu. Aufrufe wie in
      [zeppos-easy-ble](https://github.com/silver-zepp/zeppos-easy-ble): `mstOnPrepare` und
      `mstOnCharaWriteComplete` liefern je ein Objekt, das Profil braucht `uuid: true`, `size`,
      `len2`, `desc` und die Berechtigung 32
