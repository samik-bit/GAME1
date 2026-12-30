# G1320 — Hydra Bellows

Single-screen 2D Resource Management game set inside braided delta aqueducts.

## Level 1 Verification Log

- **Fresh Load & First Hint:**
  - **Input:** Open `http://localhost:8132/index.html`, click **START FORGE**.
  - **Observed:** Overlay hides, `requestAnimationFrame` loop runs, and the on-canvas hint (`"Drag from an AIR bladder → bank off an amber bumper → hit BELLOWS"`) is visible until the first successful bellows pump/rebound.
- **Incorrect Action (Direct Hit Without Rebound):**
  - **Input:** Drag from an `AIR` bladder straight into a `BELLOWS` without banking off an angled bumper wall.
  - **Observed:** Pulse fizzles with slate particles (`rebounds === 0`), no bellows compression, no hearth heat boost, and no score credit.
- **Restart (`Retry` / `R`):**
  - **Input:** Click **RETRY** or press `R`.
  - **Observed:** Clean reset of all hearths (`82°`), bellows, air bladders (`3 / 3`), `IN-BAND` (`0.0 / 12s`), `SCORE` (`0`), and `CYCLE` (`1`).
- **Complete Winning Sequence:**
  - **Input:** Click `BELLOWS 1/2/3` (or press `1/2/3` + `Space`) and/or bank `AIR` pulses off bumper walls to keep all three linked hearths within `65°–95°` for `12.0s`.
  - **Observed:** `IN-BAND` reaches `12.0 / 12s`, HUD freezes, and `LEVEL 1 COMPLETE` overlay appears.
