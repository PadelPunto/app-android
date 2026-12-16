# 📝 Changelog – Padel Punto Panel

All changes to Padel Punto Panel, newest version first.

## 1.0.0 · not released yet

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
  a name are TEAM 1 and TEAM 2 in the device's language (EQUIPO, SQUADRA, ÉQUIPE).
- **Any screen:** Fits tablets, phones and TVs, from 4:3 to 20:9.
- **Your device keeps its name:** While Panel is on screen, the device is called `PPP-…` over
  Bluetooth. As soon as Panel leaves the screen, the device gets its own name back.
- **Bluetooth permission:** If it was refused, the start screen says so and offers “Allow”. It
  asks again, or opens the app's settings once Android no longer asks.
- **Private:** No internet access, no account, no analytics, no ads. Panel keeps only the pairing
  and the chosen design. Free and open source (GPL-3.0). Runs on Android 8 or newer.
