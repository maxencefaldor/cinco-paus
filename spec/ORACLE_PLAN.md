# Phase 1A — Oracle Harness & macOS Automation Plan

## Objective
Turn the official installed `/Applications/CincoPaus.app` (v1.10 / `1.91`) into a **reproducible, state-injectable black-box unit-test oracle** without modifying the binary or bypassing any macOS/App Store protection.

## Step 1: Save-State Inspection (Sanctioned Access)
Monkey X iOS/iOS-on-Mac apps persist state via `SaveState()` inside the app container:
- `~/Library/Containers/com.mightyvision.cinco/Data/Library/Preferences/com.mightyvision.cinco.plist`
- or `~/Library/Containers/com.mightyvision.cinco/Data/Documents/`

Because macOS TCC restricts third-party/terminal access to App Store containers (`Operation not permitted`) unless explicitly authorized by the user:
- Inspect the container files from an authorized Terminal (or after granting the host app App Data / Full Disk Access in **System Settings → Privacy & Security**).
- Capture 2–3 consecutive snapshots (e.g., fresh run start → after 1 move → after 1 wand shot) and diff them to decode every field of the save representation.

## Step 2: Test State Injection (Editable Oracle Check)
Verify two critical properties:
1. **Mutate & Reload:** Modify one safe field (e.g., player HP or position) in a backed-up copy of the save file, launch `CincoPaus.app`, and confirm the game loads the exact edited state (checking whether any checksum/integrity check exists).
2. **Post-Action Flush:** Perform 1 action, quit `CincoPaus.app`, and confirm the updated state is flushed immediately to disk.

## Step 3: Automated macOS GUI ("Computer Use") Driver
Once the user grants the standard macOS permissions in **System Settings → Privacy & Security** to the host app/terminal:
- **Screen Recording** → lets the agent run `screencapture` on the `CincoPaus` window and visually read the board, sprites, and official Portuguese/German help text directly via image inspection.
- **Accessibility** → lets the agent drive `open -a CincoPaus`, focus the window, click exact grid tiles / wands / help buttons via `osascript` or Python `Quartz.CoreGraphics` `CGEvent`, and quit cleanly.
- **Full Disk Access / App Data** → lets the oracle script read and write the save plist directly between test cases (always keeping a pristine backup of the user's real save!).

## Differential Test Loop (Once Steps 1–3 Pass)
For each test fixture in `spec/oracle_cases/`:
1. Backup user save; write fixture `pre_state` into the save file.
2. Launch `CincoPaus.app`, capture pre-action screenshot (optional), send exact input click(s) for `action`, capture post-action screenshot, quit app.
3. Parse `post_state` from the save file and assert 100% field-for-field equality against `cinco-core`'s `step(pre_state, action)`.
4. Restore user's original save backup.
