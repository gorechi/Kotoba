# Kotoba improvement plan

> Reference document for discussion. Item numbers (`1.1`, `2.3`, etc.) can be used in conversations, commits, and tasks.

- **Date:** 2026-11-10
- **Branch:** `feature/data-reliability` → `main`
- **Latest release:** 1.8.0 — items 1.1–1.6
- **Currently in progress:** —
- **Status:** `[ ]` not started · `[~]` in progress · `[x]` done · `[–]` decided not to do
- **Priorities:** `P0` — data and safety · `P1` — reliability and foundation · `P2` — UX, performance, and structure · `P3` — new capabilities

---

## 1. Data reliability (P0)

### 1.1. Strict import validation and safety copy `[x]`

**Problem.** `normalizeData()` always adds built-in decks and cards and does not reject garbage. `BackupPanel` uses it for preview. If an arbitrary JSON file is selected, the preview shows plausible numbers, and after confirmation the data is replaced with the starting set.

**What to do:**

- a dedicated backup validator: an object, `decks`/`cards` arrays, at least one valid deck, support for `version: 1/2` and legacy files without a version;
- a preview with real counts from the file and the number of skipped damaged records;
- rejecting an import with a clear message if the file does not look like a Kotoba backup;
- an automatic safety copy of current data to `%APPDATA%\Kotoba\backups\` before import;
- if the safety copy could not be created — the import is cancelled;
- two modes: **“Replace everything”** and **“Add decks”** (without duplicating built-in decks);
- import undo in the current session.

**Acceptance criteria:**

- a random JSON file (`{ "hello": "world" }`) does not open import confirmation;
- a valid backup shows real deck and card counts;
- before import, a `backups/kotoba-before-import-*.json` file appears;
- “Add decks” mode preserves current data and adds only custom decks from the backup;
- after import, “Undo import” can be clicked to restore previous data;
- `npm run build` passes, with no console errors.

**Files:** `src/lib/backup.ts`, `src/lib/normalize.ts`, `src/components/BackupPanel.tsx`, `electron/backup.cjs`, `electron/main.cjs`, `electron/preload.cjs`, `src/types.ts`, `src/styles.css`.

**Implemented in branch `feature/data-reliability`:**

- `inspectBackup()` checks the file shape and does not mix in seed data;
- preview shows valid decks/cards and skipped records;
- invalid JSON is rejected before confirmation opens;
- Electron creates `backups/kotoba-before-import-*.json`; on error the import is cancelled;
- “Replace everything” and “Add decks” modes;
- the “Undo import” button persists when navigating between pages;
- `npm run build` passes.

### 1.2. Recovery after a damaged file `[x]`

If `kotoba-content.json` fails to parse, `readParts()` returns `null`, `normalizeData(null)` creates seed data, and `dirtyRef` starts as `ALL_DIRTY` — the first autosave overwrites content, settings, progress, and history. We need to distinguish a missing file from damage, keep `.bak`, not save automatically after an error, and show a recovery/import screen.

**What was done:**

- file logic was extracted into `electron/storage.cjs` and covered by a scenario check;
- when writing, the previous version of each file is preserved in `.bak`;
- a damaged file is renamed to `*.corrupt-<date>` and is not overwritten;
- if `.bak` exists, data is restored automatically, the main file is returned to its place, and the app shows the notice “Some data has been recovered…”;
- if recovery failed, the app shows the recovery screen and **does not save** anything until an action is chosen;
- on that screen you can import a backup, try again, open the data folder, or start with an empty profile;
- the blocked state is stored in `kotoba-recovery.json` and survives a restart;
- damaged settings do not block the app: default values are used and a warning is shown;
- a missing `kotoba-content.json` when progress/history/settings exist also opens the recovery screen instead of silently seeding data.

**Acceptance criteria:**

- damaged content without `.bak` → recovery screen, no new data is written;
- damaged content with `.bak` → the app starts, data is recovered, and a banner is shown;
- damaged progress with `.bak` → progress is recovered;
- damaged settings → the app works with default values and warns;
- after closing on the recovery screen and relaunching, the screen remains;
- importing a backup and “start from scratch” bring the app back to work;
- `npm run build` passes, with no console errors.

**Files:** `electron/storage.cjs`, `electron/main.cjs`, `src/lib/storage.ts`, `src/state/store.tsx`, `src/components/RecoveryScreen.tsx`, `src/App.tsx`, `src/components/Icon.tsx`, `src/styles.css`.

### 1.3. Visible save status `[x]`

`persistDirty()` swallows the error and marks data dirty for retry, but the user sees nothing. Synchronous saving on close also swallows the error and returns `true`. We need a “Saved / Failed to save” indicator, a retry, and correct handling of synchronous errors.

**What was done:**

- a `saveState` state was added to the store: `idle / saving / saved / error`;
- the window header shows “Saving…” and “Saved” (the latter hides after ~2 seconds);
- on error, the header shows a red “Not saved” status with a “Retry” button;
- a banner with an explanation and retry button is shown additionally;
- `flush()` now returns `boolean`, waits for the current write, and retries until all accumulated changes are saved;
- the window close button does not close the app if saving failed;
- `savePartsSync` returns the real write result instead of always `true`;
- `saveStorageSync()` and `flushSync()` return `boolean`, so a synchronous write error is no longer lost;
- errors are logged to the console with the prefix `[kotoba] save failed` for diagnostics.

**Acceptance criteria:**

- on a normal change, “Saving…” → “Saved” statuses are visible;
- on error, “Not saved” and a retry banner are visible;
- retrying during an ongoing error keeps the error status;
- after a successful retry, the banner disappears and the status becomes “Saved”;
- closing the window does not happen while a save error persists;
- closing happens after a successful save;
- `npm run build` passes.

**Files:** `src/state/store.tsx`, `src/components/TitleBar.tsx`, `src/App.tsx`, `src/lib/storage.ts`, `src/types.ts`, `electron/main.cjs`, `src/styles.css`.

### 1.4. Protection from a second instance `[x]`

Two windows can write to the same JSON files, and the last save overwrites the first. Add `app.requestSingleInstanceLock()` and focus the already open window.

**What was done:**

- `app.requestSingleInstanceLock()` is called at startup;
- if the lock is not obtained, the second instance exits through `app.quit()` before creating a window or loading data;
- on `second-instance`, the first instance:
  - restores the window from a minimized state;
  - shows it if it was hidden;
  - calls `app.focus({ steal: true })` for Windows and `mainWindow.focus()`;
- `windowReady` and `pendingFocus` flags are added: a repeated launch during startup is not lost, and focus is applied after `ready-to-show`;
- if the window does not exist yet or is already closing, focus is remembered and applied to the next created window;
- different `--user-data-dir` values can still run in parallel because they use different data sets;
- the same profile always has only one writer.

**Acceptance criteria:**

- a repeated launch exits within fractions of a second with code 0;
- the first instance stays alive and no second window is created;
- data files do not change when the second instance launches;
- after minimizing, a repeated launch restores and focuses the window;
- two instances with different `--user-data-dir` work independently;
- `npm run build` and `npm run dist` pass.

**Files:** `electron/main.cjs`.

### 1.5. Auto-backups `[x]`

Once a day and before import/reset/major update, save a copy, keep 5–7 of them, and allow restoring from the interface.

**What was done:**

- `autoBackup` and `backupFolder` were added to `Settings`; by default — daily and the app's standard folder;
- the **“Backup”** block appeared on the **“Data → Backups”** screen;
- the block contains:
  - backup folder: default `%APPDATA%\Kotoba\backups`, choosing a custom folder via the native dialog, opening the folder, and returning to the default;
  - frequency as custom radio buttons: never, on close, once a day, every two days, every three days;
  - the latest backup and the number of copies;
  - a “Create backup now” button (calls `flush()` first so the copy is fresh);
  - a hint about keeping the latest 7 copies;
- the scheduler in the main process checks the due time at startup (after 5 seconds) and then once an hour;
- “once a day / two days / three days” is counted by calendar days: one copy per period, and repeated checks on the same day create nothing;
- “on close” mode creates a copy in `window-all-closed` and `before-quit` (with protection against double triggering);
- “never” completely disables automatic copies;
- automatic copies are full JSON in the import format: decks, cards with SRS, settings, and history;
- the latest 7 automatic copies are kept; pre-import copies (`kotoba-before-import-*`) are not affected;
- file names: `kotoba-auto-YYYY-MM-DD-HHmmss.json`;
- IPC commands were added for info, creation, due check, choosing a folder, and opening a folder.

**Acceptance criteria:**

- the block is visible on the “Backups” tab and contains all 5 frequency options;
- a daily copy is created once per calendar day;
- a two/three-day copy is created only after the period expires;
- “on close” creates a copy after the app closes;
- “never” does not create automatic files;
- “create now” creates a valid copy;
- a custom folder is used by both the scheduler and manual copy;
- the default folder is not touched when a custom folder is chosen;
- after 8 copies, 7 remain;
- the copy imports through the existing import;
- `npm run build` and `npm run dist` pass.

**Files:** `src/types.ts`, `src/lib/normalize.ts`, `src/data/seed.ts`, `src/components/BackupPanel.tsx`, `src/styles.css`, `electron/backup.cjs`, `electron/storage.cjs`, `electron/main.cjs`, `electron/preload.cjs`.

### 1.6. Targeted progress writes `[x]`

Currently every answer rewrites the whole progress map, and the “Again” rating also rewrites the whole content because of `lastMistakeAt` on the card. Move `lastMistakeAt` to progress, add batching/throttling, and write on session exit.

**What was done:**

- `lastMistakeAt` moved from `Card` to `SrsState`, i.e. into the progress part;
- old data migrates on load: if `lastMistakeAt` is still in card content, it is moved to `srs.lastMistakeAt`;
- the “Again” rating no longer marks content dirty — only progress and history are rewritten;
- answers are collected into a batch:
  - the write happens 5 seconds after the last answer;
  - during continuous study, progress is written at least once every 10 seconds;
  - manual rating undo and other progress changes participate in the same batch;
- exiting the session calls `flush()` — the accumulated batch is immediately written to disk;
- on app close, synchronous flush still writes everything;
- card editing, progress reset, and other content changes are written immediately, as before;
- “mistakes for the week” and mistake sorting use `srs.lastMistakeAt`;
- resetting / marking as known clears `lastMistakeAt` along with SRS;
- backups and `readAppData` automatically receive `lastMistakeAt` from progress.

**Acceptance criteria:**

- old `lastMistakeAt` from content moves to progress;
- after migration, `kotoba-content.json` no longer contains `lastMistakeAt`;
- the “Again” rating does not rewrite content;
- several consecutive answers do not write progress on every answer;
- on pause, progress is written;
- during continuous study, progress is written at least once every 10 seconds;
- exiting the session immediately saves the remaining batch;
- “mistakes for the week” work;
- `npm run build` and `npm run dist` pass.

**Files:** `src/types.ts`, `src/lib/normalize.ts`, `src/lib/custom-study.ts`, `src/pages/CardBrowser.tsx`, `src/state/store.tsx`, `src/App.tsx`.

---

## 2. Tests, CI, and scaffolding (P1)

### 2.1. Unit tests `[ ]`

There are no tests. Cover pure modules with Vitest: `srs`, `normalize`, `backup`, `delimited`, `romaji`, `cyrillic`, `custom-study`, `updates`, `stats`.

### 2.2. CI `[ ]`

`.github/workflows/ci.yml` exists locally, but `.gitignore` contains `.github/workflows/*`, so CI is not committed to the repository. Remove the rule and add `npm run typecheck`, `npm test`, and `npm run build`.

### 2.3. Lint and formatting `[ ]`

Add Biome or ESLint + Prettier and a single `npm run check`.

### 2.4. Error Boundary `[x]`

Any render error currently produces a white screen. Add a “Something went wrong” screen with “Reload” and “Open data folder” buttons.

---

## 3. Performance and structure (P2)

### 3.1. Lazy routes `[x]`

One JS chunk was ~677 KB, and Vite was already warning. Make `CardBrowser`, `Stats`, `Decks`, Help, and kanji data lazy.

### 3.2. Font subset `[x]`

Klee One took 8.7 MB. The font was used only in “Zen” mode; after removing the mode, the font and subset were removed.

### 3.3. CSS and large components `[x]`

`styles.css` — ~7,000 lines. Split it by feature. Extract hooks and subcomponents from `CardBrowser`, `Session`, and `Decks`.

### 3.4. Targeted updates `[x]`

`structuredClone` on every edit and full array rewrites. Move to targeted immutable updates as already done in `rateCard`.

### 3.5. Update check cache `[x]`

Check no more than once a day and remember the result so GitHub is not hit on every launch.

---

## 4. Interface (P2)

### 4.1. Onboarding `[x]`

A new user needs short first-run steps: the daily goal and the first deck.

### 4.2. Daily goal on Home `[x]`

`dailyGoalProgress()` already exists but is used only in statistics. Add a ring/bar “12 of 20 today” in the hero.

### 4.3. Session actions and mnemonics `[x]`

Add “Edit card” and “Suspend” directly in the session. Extend mnemonics: currently `canUseMnemonic` allows them only for built-in kana, although the field exists on all cards.

### 4.4. Modal accessibility `[x]`

`Modal.tsx` has no focus trap, initial focus, or focus return. Add `aria-labelledby`, scroll locking, and `prefers-reduced-motion` for flip animations.

### 4.5. Window state `[x]`

Save size, position, and maximized state between launches.

### 4.6. Search and command palette `[x]`

Search in Help, `Ctrl+K` to jump to a deck/card, `S` to speak, `?` to show hotkeys.

---

## 5. New capabilities (P3)

### 5.1. Typed answer mode `[ ]`

A third mode or toggle in “Reading”: romaji/kana/kanji input with automatic checking through wanakana. It will give more honest accuracy than self-assessment.

### 5.2. TTS improvements `[ ]`

Voice and speed selection, autoplay on flip, and separate speech buttons for words.

### 5.3. Deck export and sharing `[x]`

Export a single deck to JSON and import it as a new deck. CSV card export is not part of this yet.

### 5.4. CSV: preview and duplicates `[x]`

Show the first rows, search matches by `front`/`reading` with “skip / update / add” options.

### 5.5. Leech cards `[x]`

A “problem cards” screen based on `lapses` and `lastMistakeAt`, auto-pause after N mistakes, and a preset set.

### 5.6. Reminders `[ ]`

Local notifications at a chosen time, without a server.

### 5.7. The day starts at 4 a.m. `[x]`

Currently `dayKey` is a calendar date. The “day starts at …” setting will protect the streak during study after midnight.

### 5.8. Merge import `[x]`

Included in 1.1: adding decks from a backup without replacing current data.
