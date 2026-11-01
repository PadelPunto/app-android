# Padel Punto Panel – Bluetooth protocol, version 1

How the Padel Punto watch app sends the score to the Padel Punto Panel tablet app.

## Connection

The tablet is a Bluetooth LE peripheral. The watch scans for it, connects and writes messages
into one characteristic.

| | |
|---|---|
| Device name | `PadelPuntoPanel` (the tablet app sets it) |
| Service | `e5f2a000-6b3c-4c2a-9f1e-7061646c7074` |
| Score characteristic | `e5f2a001-6b3c-4c2a-9f1e-7061646c7074`, write |
| Message | one JSON object, UTF-8 |

The watch keeps the default MTU, so one packet carries 20 bytes. Longer messages are sent as
prepared writes and put together by the tablet. Messages up to 300 characters were tested on an
Amazfit Bip 6.

## When the watch sends

- on every change of the score: a point, an undo, the start of a match
- once right after connecting (`e: "sync"`), so the panel is up to date at once

Every message carries the **whole score**, not just what changed. A lost message or a
reconnect is fixed by the next one, undo needs nothing special, and the scoring rules stay on
the watch: the panel only shows what it gets.

## Message

Example: second set, 4:3 in games, 40:40 with golden point, team 1 serves.

```json
{"v":1,"id":1761951130,"e":"point","w":null,
 "n":["TONI · MAX",""],"c":[0,1],
 "p":["40","40"],"g":[4,3],"s":[{"g":[6,4]}],"sv":0,
 "h":{"k":"golden"},"t":3130,
 "r":{"m":"golden","b":3,"gs":6,"d":"set"}}
```

Teams are always indexed `0` (team 1) and `1` (team 2).

| Field | Meaning | Values |
|---|---|---|
| `v` | format version | `1` |
| `id` | match id (start time in seconds); a new id means a new match | number |
| `e` | what just happened | `start`, `point`, `game`, `set`, `match`, `switch` (change of ends), `undo`, `sync` |
| `w` | winner of the game, set or match in `e` | `0`, `1`, `-1` (draw), `null` |
| `n` | team names; an empty name means the default, the panel shows "TEAM 1" / "TEAM 2" | `[string, string]` |
| `c` | team colors, index as in Padel Punto | `0` green, `1` blue, `2` orange, `3` pink, `4` purple, `5` red, `6` cyan, `7` white |
| `p` | points as shown on the watch | `0`, `15`, `30`, `40`, `AD`; numbers in a tiebreak |
| `g` | games in the running set | `[number, number]` |
| `s` | finished sets, in order | `{"g":[6,4]}`; with tiebreak `{"g":[7,6],"t":[7,4]}`; match tiebreak `{"t":[10,8],"m":1}` |
| `sv` | serving team | `0`, `1` |
| `h` | hint, as a key the panel translates; `null` if none | `{"k":"deuce"}`, `{"k":"deuceN","n":2}` (star point mode), `{"k":"golden"}`, `{"k":"star"}`, `{"k":"tb"}`, `{"k":"mtb"}` |
| `t` | match duration in seconds; the panel counts on by itself | number |
| `r` | rules | `m`: `adv`, `golden`, `star`; `b`: best of `1` or `3`; `gs`: games per set `4` or `6`; `d`: deciding set `set`, `noTb`, `mtb7`, `mtb` |

## Rules for the panel

- Ignore fields you don't know. New fields can be added in version 1 without breaking older
  panels; only a change that older panels would show wrongly raises `v`.
- Show a message with a higher `v` than you know as far as you can, and say that the app should
  be updated.

## Not sent

Heart rate (personal), the serve side and watch settings such as voice or volume.

## Later

- training (Americano, race to a target) with its own view on the panel
- court time ("court ends in 12 min")
