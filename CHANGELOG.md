# 📝 Changelog – Padel Punto Panel

All changes to Padel Punto Panel, newest version first.

## 1.1.3 · 2026-12-26

> A new app icon, and Panel is easier on the battery.

### 🔧 Changed

- **New app icon:** racket and ball in front of a tablet, so Panel is easy to tell from the watch app. Nothing
  is cut off any more on devices with round icons.
- **Design pictures** on the start screen now show the LED dots of Classic, Stadium and Versus.
- **Runs lighter:** Studio and Pista kept the tablet busy all the time, even behind the start screen. The
  ball of the serving team now glows or hops once, then rests a moment. That saves battery and heat.
- **Smoother points:** all designs draw a new score with less work, and the match time no longer skips a second.

### 🔒 Security

- **Broken messages:** every field from the watch is checked more strictly. A broken team name or hint no
  longer keeps the score from being shown.
- **Older Android versions:** another app can no longer place itself into the window of Panel.

## 1.1.2 · 2026-12-25

> Announcements no longer cover the score, and only your own watch counts as connected.

### 🐛 Fixed

- **Counting on quickly:** “GAME” no longer covers the next point (Studio, Pista); every announcement
  ends as soon as the next point arrives.
- **Change of ends** now also appears in Classic, Stadium and Versus after a won game. Before, “GAME”
  stayed until the next point; now it makes room for the hint or the match time.
- **Pista:** on tablets a long hint no longer covers a long team name.
- **Studio** no longer shows the games of the last set twice after the match.
- **“Connected”** is shown only for your own watch. Other devices are disconnected after 15 seconds.
- The bar no longer says “Waiting for …” next to “… connected”.

## 1.1.1 · 2026-12-24

> Classic is the new standard design.

### 🔧 Changed

- **Classic is the standard:** Panel starts with Classic instead of Stadium. A design you chose
  yourself stays, and all five are still there under “Design”.

## 1.1.0 · 2026-12-24

> Three new LED designs and a new start screen that tells you the one next step.

### ✨ New

- **Three LED designs:** Stadium, Classic and Versus, black with bright points like a real scoreboard.
  Stadium is the new standard. A design you chose yourself stays.
- **New names:** Arena is now Studio, Court is now Pista.
- **New start screen:** the next step big on the left, on the right the design as a picture, your
  watch and info.
- **Pin the screen:** under “Info”, so nobody closes Panel by accident.
- **Info:** version, help and what Panel does with your data (nothing leaves the device).

### 🔧 Changed

- **During a match** the bar only leads to the start screen. Design and unpairing are found there.
- **Text size** follows the screen, not the font size set in Android, so nothing is cut off.
- **Back** first closes an open page instead of the app.
- **Where to pair on the watch:** Panel names the round Panel button right of the logo (Padel Punto
  2.0.1), and the options for older watch versions.

### 🐛 Fixed

- **Phones with a camera hole:** the hole no longer covers a part of the scoreboard.
- **Pista (Court) on phones:** the logo is no longer cut off, more space between the points and the serve.
- **Match time after a break:** Panel takes over the shorter match time of Padel Punto 2.0.1, without
  the time the match was left.

## 1.0.1 · 2026-12-18

> Panel now works on older tablets with Android 8 and 9, and asks for less.

### 🐛 Fixed

- **Older tablets:** On Android 8 and 9 with a web view that was never updated, the scoreboard
  fell apart (tiny text, a bare table instead of the board). Both designs and the start screen
  now look as they should there too.
- **Over-long messages:** A message longer than the Bluetooth protocol allows (512 bytes) is
  dropped instead of being put together.

### 🔧 Changed

- **Fewer permissions:** At the start Panel only takes what it needs to be found and to connect.
  It looks for nearby devices only when you tap “Pair watch”, and pairing works without it too.
- **Update hint:** If a newer watch app sends a newer message format, Panel says “Please update
  Panel” in the corner and keeps showing the score as well as it can.
- **Your pairing stays on this device:** It is no longer part of Android's backup or of a move to
  a new device. On a new device, pair the watch again.

## 1.0.0 · 2026-12-17

> The first version: the score from Padel Punto on your Amazfit watch, live and big on an Android
> tablet or phone at the court. Needs Padel Punto 2.0.0 or newer on the watch.

### ✨ New

- **Live score:** Points, games, sets, serve, team names and the running match time arrive from
  the watch over Bluetooth LE as soon as they change. Panel shows deuce, golden point, star point,
  tiebreak and match tiebreak, game, set and match point, change of ends, and the result at the
  end. The watch stays in charge: if Panel loses the connection, the watch keeps counting and
  catches Panel up when it is back.
- **Two designs, Arena and Court:** Tap the screen, then “Design” in the bar at the bottom. Panel
  remembers your choice.
- **Start screen in three steps:** Pair the watch, start a match, play. The current step lights
  up, finished steps get a tick.
- **Pairing with a check number:** Tap “Pair watch” in Panel, then on the watch Options › “Pair
  panel” and “Pair”. Both show the same number; tap “Yes” in Panel and the watch is paired. If
  the numbers differ, tap “No”. Every Panel has its own code (`PPP-` and four digits), so several
  courts side by side don't get in each other's way.
- **Only your watch:** Panel takes the score only from the watch it is paired with and ignores
  anything else it receives. Unpair any time in the bar at the bottom: a watch that is no longer
  paired sees it, as its Panel sign turns grey.
- **After the match:** The time stops and the result stays for 3 minutes, then the start screen
  comes back. “Leave” on the watch shows “Paused”; “Continue” on the watch carries on. If the
  watch is gone for 15 seconds, Panel shows “Watch disconnected” and stops the time.
- **Five languages:** English, German, Spanish, Italian and French, following the language of the
  device (English for any other language), with the same padel words as the watch. Teams without
  a name are called by their color, as on the watch (GREEN, BLUE, VERDE …).
- **Any screen:** Fits tablets, phones and TVs, from 4:3 to 20:9.
- **Your device keeps its name:** While Panel is on screen, the device is called `PPP-…` over
  Bluetooth. As soon as Panel leaves the screen, the device gets its own name back.
- **Bluetooth permission:** If it was refused, the start screen says so and offers “Allow”. It
  asks again, or opens the app's settings once Android no longer asks.
- **Private:** No internet access, no account, no analytics, no ads. Panel keeps only the pairing
  and the chosen design. Free and open source (GPL-3.0). Runs on Android 8 or newer.
