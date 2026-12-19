# CRAZY TAXI (Three.js Arcade)

A sunny 1999 Sega Dreamcast / NAOMI arcade-inspired **Crazy Taxi** recreation built with **Three.js** and procedural Web Audio — 100% offline fullscreen PWA ready.

## Features
- **Sunny San Francisco-Inspired Open 3D City (`city.js`):** Steep launchable Nob-Hill avenues, downtown skyscrapers, golden beach, turquoise Pacific Ocean, driveable wooden Seaside Pier, arcade jump ramps, 10 bold-signed landmarks (`PIZZA PARLOR`, `BURGER JOINT`, `DOWNTOWN MALL`, `BASEBALL PARK`, `HILLTOP CHURCH`, `CABLE CAR DEPOT`, `TRAIN STATION`, `SEASIDE PIER`, `SUNSET BEACH`, `SKYLINE TOWER`), moving traffic, and knockable cones, crates, hydrants & beach umbrellas.
- **Iconic Arcade Gameplay (`game.js`):**
  - Giant floating 3D green overhead navigation arrow pointing straight to your active destination (or nearest waiting customer).
  - Color-coded passengers (`GREEN` long fare, `YELLOW` medium, `ORANGE` quick dash) with pulsing pickup rings & towering drop-off beacons.
  - **Crazy Moves:** `CRAZY DASH` (`Shift` / `B` / `RB` / Touch `DASH` / or classic `Brake → Gas` tap!), `CRAZY DRIFT`, `CRAZY THROUGH` near-miss traffic chains, and `CRAZY JUMP` hill/ramp airtime tips.
  - 4 selectable drivers (`AXEL`, `B.D. JOE`, `GENA`, `GUS`), 60s countdown clock with `+2s..+5s` drop-off extensions, `SPEEDY / NORMAL / SLOW` ratings, and `CLASS S..E` license ranks.
- **Procedural Sega Arcade Audio & Voices (`audio.js`):** Dynamic V8 engine pitch, tire drift screech, horn, cash-register chimes, a toggleable 188 BPM skate-punk loop with lead guitar riff, and full **Arcade Voice Engine** (announcer, all 4 drivers, and dynamic landmark-naming customers with HUD speech captions and BGM ducking).
- **Controls:**
  - **Touch:** Left `◄`/`►` steer, center `DASH` + `DRIFT`, right `BRAKE/REV` + `GAS`.
  - **Gamepad:** Left Stick/D-Pad steer, `RT`/`A` Gas, `LT`/`X` Brake/Rev, `B`/`RB` Crazy Dash, `Y`/`LB` Drift, `Start` Pause.
  - **Keyboard:** `W`/`↑` Gas · `S`/`↓` Brake/Rev · `A`/`D` or `←`/`→` Steer · `Space` Drift · `Shift` Crazy Dash · `H` Horn · `P` Pause · `M` Mute · `V` Voices · `B` Music.

## Running Locally & Testing

```bash
node test_game.js
python3 -m http.server 8080
```
