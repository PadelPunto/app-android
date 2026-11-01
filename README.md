# Padel Punto Panel

Scoreboard app for an Android tablet. It shows the live score of
[Padel Punto](https://github.com/fat-toni/PadelPunto) (Zepp OS watch app) in big numbers next to
the court. The watch sends the score directly over Bluetooth LE, no phone needed.

Status: early test. The app shows a sample scoreboard; Bluetooth is not built yet.

## Build

Needs JDK 17 and the Android SDK (`sdk.dir` in `local.properties`).

```bash
./gradlew installDebug   # build and install on the connected tablet
```

The scoreboard itself is plain HTML/CSS in `app/src/main/assets/index.html`.
