<p align="center">
  <img src="docs/images/banner.png" alt="Padel Punto Panel – Your watch keeps the score, the tablet shows it big. Live scoreboard for Padel Punto">
</p>

<p align="center">
  <a href="https://github.com/PadelPunto/app-android/releases/latest"><img src="https://img.shields.io/badge/download-releases-d4f53c?labelColor=23272c&style=for-the-badge" alt="Download the latest version"></a>
  <img src="https://img.shields.io/badge/Android-8%2B%20tablet%20or%20phone-d4f53c?labelColor=23272c&style=for-the-badge" alt="Android 8+ tablet or phone">
  <img src="https://img.shields.io/badge/for-Padel%20Punto-d4f53c?labelColor=23272c&style=for-the-badge" alt="For Padel Punto">
  <img src="https://img.shields.io/badge/Bluetooth-LE-d4f53c?labelColor=23272c&style=for-the-badge" alt="Bluetooth LE">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-d4f53c?labelColor=23272c&style=for-the-badge" alt="GPL-3.0 License"></a>
</p>

<p align="center">
  <a href="https://padelpunto.github.io"><b>Website</b></a> ·
  <a href="#-install">Install</a> ·
  <a href="#-how-it-works">How it works</a> ·
  <a href="#-five-designs">Designs</a> ·
  <a href="#-pairing">Pairing</a> ·
  <a href="#-privacy">Privacy</a> ·
  <a href="#-build">Build</a>
</p>

<h3 align="center">
  You count on your wrist with <a href="https://github.com/PadelPunto/watch-zepp">Padel Punto</a>.<br>
  Everyone at the court sees the score – big, live, point by point.
</h3>

<br>

<p align="center">
  <img src="docs/images/tablet/board.png" alt="Classic design: SMASHERS against VIBORAS, second set, 40:30, game point" width="720">
</p>

## 🎾 How it works

<table>
  <tr>
    <td width="33%" valign="top" align="center">
      <h3>⌚</h3>
      <h4>Count on the watch</h4>
      <p>Tap your side after every point in Padel Punto, just like always.</p>
    </td>
    <td width="33%" valign="top" align="center">
      <h3>📡</h3>
      <h4>Sent straight away</h4>
      <p>The watch sends the whole score to the tablet over Bluetooth LE. No phone, no Wi‑Fi, no cloud.</p>
    </td>
    <td width="33%" valign="top" align="center">
      <h3>📺</h3>
      <h4>Shown big</h4>
      <p>The tablet on the fence shows points, games, sets, serve and the running time for everyone.</p>
    </td>
  </tr>
</table>

The watch stays in charge: if the tablet runs out of battery or loses the connection, Padel Punto
simply keeps counting and catches the tablet up as soon as it is back.

## ✨ Five designs

Pick the one you like on the start screen under “Design”. The tablet remembers it. During a match, tap
the screen and then “Home” to get there.

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/board.png" alt="Classic design: 40:30, game point">
      <h4>Classic (standard)</h4>
      <p>An LED board with the names in the team colors and the time in a box on the middle line.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/band.png" alt="Stadium design: 40:40, Golden Point">
      <h4>Stadium</h4>
      <p>An LED board: one row per team, the band in the middle carries the time and what matters now.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/duel.png" alt="Versus design: 30:40, game point, 4:4 in games">
      <h4>Versus</h4>
      <p>An LED board side by side: the biggest points, the games in the middle.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/arena.png" alt="Studio design">
      <h4>Studio</h4>
      <p>A TV-style scoreboard: sets, games and points in rows, live chip, set and time at the top.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/court.png" alt="Pista design: 40:15, game point, 4:3 in games">
      <h4>Pista</h4>
      <p>Two halves of a court in the team colors, huge points, the games in the middle.</p>
    </td>
  </tr>
</table>

Team names and colors come from the options of Padel Punto on the watch (names up to 8
characters); a team without a name is called by its color, as on the watch (GREEN, BLUE …).

All show what matters at the moment: <b>game, set and match point</b>, <b>deuce</b>, <b>Golden Point</b>,
<b>Star Point</b>, <b>tiebreak</b>, <b>change of ends</b>, and the winner when it is over. A
few minutes after the match the start screen comes back by itself.

## 🔗 Pairing

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/home.png" alt="Start screen: pair the watch; tiles for design, watch and info">
      <h4>One next step</h4>
      <p>The start screen tells you what to do next: pair the watch once, then just start a match on it.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/tablet/check.png" alt="Pairing: the tablet asks whether the watch shows 27">
      <h4>Same number? Paired.</h4>
      <p>Tap “Pair watch” on the tablet, then on the watch the Panel button next to the logo (Padel Punto 2.0.0: Options › “Pair panel”) and “Pair”. Both show the same number – tap “Yes” and you're done.</p>
    </td>
  </tr>
</table>

- The tablet only takes the score from the watch it is paired with, and the watch only connects to
  its own tablet (`PPP-` and a 4-digit code). Several courts side by side don't get in each other's
  way.
- Unpair any time on the start screen under “Watch”.
- “Info” has the version, help and “Pin the screen”: then nobody closes Panel by accident.

## 🔒 Privacy

The score goes straight from your watch to your tablet over Bluetooth and nowhere else. The app
has no internet access, no account, no analytics and no ads. It is free and open source. It keeps only the pairing and the
chosen design. What the watch sends is written down in [`PROTOCOL.md`](https://github.com/PadelPunto/protocol/blob/main/PROTOCOL.md) of the shared protocol repository.

## 📋 What you need

- An **Android tablet or phone** (Android 8 or newer, with an up-to-date Android System WebView) that can
  act as a Bluetooth LE device. Tested on a
  Samsung Galaxy Tab A7 (SM-T500) and a Galaxy A55 phone.
- An **Amazfit watch with [Padel Punto](https://github.com/PadelPunto/watch-zepp) 2.0 or newer** from the Zepp App Store.

The tablet's texts follow its language: English, German, Spanish, Italian or French, like Padel Punto
(English for any other language).

## 📥 Install

1. Download `PadelPuntoPanel-….apk` from the
   **[Releases](https://github.com/PadelPunto/app-android/releases/latest)** on the tablet.
2. Open it and allow installing from this source when Android asks.
3. Start Padel Punto Panel, allow Bluetooth (“Nearby devices”) and tap “Pair watch”.

Updates install over the old version and keep the pairing.

Step by step with pictures: **[Set up Panel](https://padelpunto.github.io/help/panel.html)** on the website.

## 🛠 Build

Needs JDK 17 and the Android SDK (`sdk.dir` in `local.properties`).

```bash
./gradlew installDebug   # build and install on the connected tablet
bash tools/release_apk.sh   # signed release APK in dist/ (key path: release.keystore= in local.properties)
node --test test/           # tests of the scoreboard page, needs only Node and Chromium
./gradlew testDebugUnitTest # tests of the Bluetooth part, on a simulated Android
```

The tests play whole matches in every design in a headless browser and check that the score is right, that nothing is cut off
or covered, and that a design rests while nothing happens. Another browser: `CHROMIUM=google-chrome`; without one they are skipped.

The Bluetooth tests play the watch against the real `BlePanel.kt`: pairing, whose messages are taken, long messages in
pieces, lost connections and the Bluetooth name.

With Padel Punto next to this repository (`../Uhr`), its tests also play whole matches on the
simulated watch and compare what this page shows with the watch's scoring
(`test/app/tablet.test.mjs` there).

| Where | What |
| --- | --- |
| `app/src/main/java/…/BlePanel.kt` | Bluetooth LE: advertising, pairing, receiving the score |
| `app/src/main/java/…/MainActivity.kt` | Full-screen WebView, passes messages to the page |
| `app/src/main/assets/designs/` | The designs in HTML/CSS (shared: `texts.js` words, `score.js` message → score, `home.js` start screen and pairing, `panel.js` clock and drawing; `led.js` for the three LED designs); open with `?demo` in a browser to see them play |
| [`PROTOCOL.md`](https://github.com/PadelPunto/protocol/blob/main/PROTOCOL.md) | What the watch sends, and how pairing works |
| `app/src/main/res/values*/strings.xml` | The status texts of the app in five languages (the words of the scoreboard are in `texts.js`) |
| `test/` | Tests of the scripts in `designs/`, and of the designs in a browser (`designs.test.mjs`) |
| `app/src/test/` | Tests of the Bluetooth part (`BlePanelTest.kt`) |
| `tools/icon.mjs` | Draws the app icon from the logo |
| `tools/screens.mjs` | Takes the pictures of the designs for the start screen and this README |
| `tools/browser.mjs` | Drives the headless browser for the pictures and the tests |
| `tools/readme_art.py` | Puts them into the tablet frame and draws the banner |

## 📄 License

[GPL-3.0](LICENSE), like Padel Punto. Free to use, change and share – changes stay open source too.

The fonts in `app/src/main/assets/designs/fonts/` keep their own licences, which ship with the app:
[Barlow Condensed](app/src/main/assets/designs/fonts/OFL-BarlowCondensed.txt) under the SIL Open Font License,
[Ubuntu](app/src/main/assets/designs/fonts/UFL.txt) under the Ubuntu Font Licence.
