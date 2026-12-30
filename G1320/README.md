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

## Level 1 & Level 2 Regression Checklist (Step 19)

- **Status:** Unrun in automated browser (`chrome_devtools` MCP unavailable in this environment).
- **L1 → L2 Sequence:**
  - Start L1 (`START FORGE`), sustain all 3 hearths in `65°–95°` for `12.0s` → `LEVEL 1 COMPLETE` → click `NEXT: LEVEL 2`.
- **L2 Keyboard & Pointer:**
  - Direct clicks / `Space` on `BELLOWS` in L2 are blocked (`requireIndirectOnly: true`, red invalid outline).
  - Dragging `AIR` bladders to bank off split-lane angled bumpers into `BELLOWS` heats linked hearths (`+100 * rebounds` score, emerald success outline).
- **Boundary Cases & Failure:**
  - Direct `AIR` pulse without rebound (`rebounds === 0`) fizzles with red invalid outline and no credit.
  - Hitting an active silted floodgate lock (`hazardState === "active"`) clogs the pulse; recovery/warning phases allow passage.
  - Any hearth dropping to `0°` triggers `FORGE EXTINGUISHED` with exact reason (`<HEARTH> went cold!`).
- **Three Restarts:**
  - `RETRY` / `R` resets the current stage cleanly; `PLAY AGAIN` after L2 win restores L1 (`state.level = 1`) with a single `requestAnimationFrame` loop.
