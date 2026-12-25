# Kotoba automated tests

This document describes the strategy, current coverage, and rules for adding tests.

## Why

The main risks in this project are not in the layout but in silent failures:

- SRS recalculates intervals incorrectly;
- a data migration corrupts old cards;
- importing a backup overwrites progress;
- set and session filters return the wrong cards.

These are the places covered first.

## Stack

- **Vitest 5** — runs on the same Vite configuration, without a separate bundler.
- **`node` environment** — for pure logic. Component tests use `jsdom` and Testing Library.
- **V8 coverage** — built-in report without additional infrastructure.
- Fixtures — `src/test/factories.ts`.

## Commands

```bash
npm test            # one run
npm run test:watch  # watch mode
npm run test:coverage
npm run check       # types + tests
```

Tests are not part of `npm run build`: the build stays fast, while the full check is `npm run check`.

## Where tests live

Next to the modules: `src/lib/srs.test.ts`, `src/lib/normalize.test.ts`, and so on.
Electron integration tests live in the same place (`src/lib/electron-storage.test.ts`, `src/lib/electron-backup.test.ts`) and work with temporary folders.
Tests are not imported by the app and do not enter the bundle.

## What is already covered

- **SRS:** all ratings, ease bounds, maximum interval, manual “known”, and interval formatting.
- **Progress operations:** rating a card and the undo snapshot, rollback preserving the work counter, resetting progress for the whole collection, a deck, and selected cards.
- **Data:** normalization and migrations, settings, history, trash, custom sets, and card script.
- **Backups:** file validation, replace and merge modes.
- **CSV/TSV import:** delimiter detection, quotes, line breaks, BOM, encodings; auto-detection and manual selection of UTF-8, UTF-16, Windows-1251, Shift-JIS/CP932, and EUC-JP; Japanese text fixtures in CP932/EUC-JP, table recalculation and repeated auto-mapping when the encoding changes; header auto-mapping, case/separator normalization, header-row detection, order suggestion for files without headers, preserving manual mapping when changing the template; mapping fields by template, phrase import with all contextual fields, `kanaForm`/`kanjiForm`, mnemonics, verb/adjective classes/forms/observed forms, old CSV without new columns; auto-filling readings and forms for words/phrases/verbs/adjectives from the dictionary and analyzer, transcription, preserving an explicit reading, disabling auto-fill, marking auto-filled fields in the preview; duplicates across the whole collection by lemma/form/entry with the reason and deck, homonyms are not merged, repeated rows in the file and skip/update/add actions; safe updates only for mapped non-empty fields, preserving the template without an explicit checkbox, merging/replacing tags, readings, and observed forms, “before → after” preview; multiple kanji readings with and without types, auto-fill from KANJIDIC2, old single-reading columns, empty columns without empty readings, unknown enum values, adding/replacing readings on update, reading types and template fields in the preview; data snapshot and CSV import undo, safety backup and confirmation when copying fails, shared snapshot with backup import; row validation by template (single kanji, meaning/reading, politeness and class enums, reading types and format, soft warnings), skip reasons, and a summary by error type; paginated preview of 100+ rows, “All / New / Duplicates / Errors” filters, row search, phrase template fields and kanji readings, updating the import plan when a duplicate action changes; pasting TSV/CSV from the clipboard with quotes and line breaks, a queue of multiple files with statuses and row counters, sequential processing, preserving remaining files when one fails, per-file settings and applying settings to the whole queue; utilities for parsing tags, enum fields, manual forms, merging readings, and counting rows.
- **Readings in the card form:** empty readings, romaji and Cyrillic transcription, labels for kana and type changes, KANJIDIC2 reading auto-generation with types.
- **Trash:** deleting cards and decks, cards of a deleted deck one by one, choosing a deck on restore, retention period, and “never”.
- **Decks:** merging, splitting, transfer between installations, built-in deck permissions; deck import preview with template, distribution, and duplicates, “all / new only / manual” card selection, import into a new or existing deck, skip/update/add actions for duplicates, preserving SRS/order/IDs of existing cards, and protection of target decks.
- **Kanji without cards:** collecting characters from words by `kanjiForm`/`front`, excluding characters that already have kanji cards, sorting by word count and example order, the banner on the “Kanji” tab and navigation to the overview, empty state, semi-transparent watermark character, creating a kanji card, the words modal, and opening a word preview.
- **CSV card export:** template columns without `jlpt`/`frequency`, UTF-8 BOM and CRLF, escaping quotes/commas/line breaks, kanji readings with types, verb/adjective forms, header compatibility with import auto-mapping, the export panel for a deck or all cards in Electron and the browser, save error; round-trip “export → import” for a word, kanji, phrase, and verb.
- **Session restore:** `activeSession` snapshot (queue, position, mode, stats, mistakes, custom selection, and chunk plan), saving after every transition and clearing on normal completion, restoring position/stats/mistakes in `Session`, hiding “Continue” without an active session and for deleted/empty/invalid data, the separate `session` part in IndexedDB/`localStorage` and Electron without `.bak`, and ignoring a corrupted session file.
- **Decks section:** template tabs, deck filtering, creating from a tab with a preselected template, the create button and create tile.
- **Sessions:** queue with daily limits, order, and practice.
- **Answer input:** romaji, kana, and Cyrillic, long vowel variants, punctuation, “almost correct” typos, targets by template, session flow (check, automatic rating, manual correction, skip, undo, focus, Escape), and separate input stats.
- **Custom sets:** all filters, including script.
- **Statistics:** activity calendar, streak, accuracy, forecasts, records, and load.
- **Transcriptions and punctuation:** romaji, Cyrillic, Japanese signs, and no extra hyphens.
- **Kana input:** romaji and Cyrillic, yōon, っ, ー, ん, and separators.
- **Dropdown:** selection with mouse and keyboard, disabled options, `optgroup` groups with labels and separators, closing with Escape.
- **Sidebar:** aria state, preserving collapsed state, labels remain in the markup.
- **Card preview and speech:** shared preview modal, words with this kanji, and the pronounce button.
- **Speech autoplay:** “off / reading only / always” modes and the default value.
- **Tags:** full-width field, suggestions after adding the first tag, and the list in a portal.
- **Card duplicates:** global setting, search by spelling, dictionary entry, reading, and part of speech (`食べる` / `食べた`, `行く` / `行きます`), separating homonyms such as `はし` with different meanings, matching unknown words by exact form, the handling dialog, and the deny mode.
- **Morphology:** normalized kuromojin tokens, base-form lookup for verbs and adjectives, compound verbs, false candidates, template matching, the single-kanji rule, and the soft “Word” template suggestion (`食べる` → Verb, `美しい`/`静か` → Adjective, no suggestion for `赤`, `勉強`, ambiguous or unknown words; saving stays unblocked and the hint disappears after switching the template).
- **Part of speech and lemma:** contextual analysis in a sentence, form reading and lemma, compound forms, dictionary part of speech, single kanji, unknown word, integration with the reader and translation workspace, and the keyboard trigger for analysis.
- **Text tokenization:** merging inflected forms and auxiliary verbs, non-clickable particles and punctuation, unknown words, exact coverage and UTF-16 offsets, suffixes and する verbs, version-based cache, long text through a worker, automatic underline boundaries, and keyboard traversal of words in the reader.
- **Dictionary glosses:** finding a card by the token's dictionary lemma (`食べた`, `行きました`, `食べちゃった`), preserving offsets, skipping particles and function words through the dictionary, all matching cards for multiple lemmas, and precedence of exact and manual marks.
- **Dictionary readings:** manifest and `readings.json` validity, common readings first (`赤` → `あか`, `白` → only `しろ`), multiple readings (`端`, `上`), the `usuallyKana` marker, kana input without homonymous readings, empty result for an unknown word, the synchronous path after loading; fallback for a derived form without its own entry (`優しさ` → `やさしさ`, while `未知語` without a form does not get an invented reading); card-form suggestions: icon in the “Reading” field, opening/closing the hint, reading order and selection, Cyrillic, moving kanji from the kana field, no auto-substitution or icon for unknown/kana words.
- **Furigana:** laying out readings over kanji (`食べる`, `古い`, `お茶`, `食べ物`, `日本語`), katakana and punctuation, mismatch fallback, reading from a word or kanji card, token reading; `FuriganaText` does not change `textContent`; `off` / `button` / `always` modes, toggle in the session, card preview, and reader, furigana in text and translation, and preserving the source text with marks and furigana. **Only above unknown kanji:** the settings checkbox on/off, the setting defaulting to off and persisting through normalization, per-segment hiding for mixed words while preserving `textContent`, hiding for all-known words and fallback, hiding in study/CardPreview/reader/translation, and hints disappearing when the card collection updates.
- **Part-of-speech dictionary:** reproducible core index build, validation words, variants map, `common` for a specific form, rare reading of `白`, template check through JMdict, unknown/ambiguous states, and refining the verb class after a dictionary response.
- **Card model:** migrating kana cards to “Word”, `kanaForm`/`kanjiForm`, duplicates by form, `front` as the main form, and old backups.
- **Template capabilities:** the registry of fields, forms, and checks; lists of custom and word-like templates are derived from it.
- **Data migrations:** the `v1 → v2 → v3` version chain, converting kana cards to words, one-time template repair, preserving SRS and trash; loading an old version 2 backup.
- **Data protection:** moving into and out of a protected deck, deleting system cards and decks, and saving a system-deck card through the form.
- **Text search:** title, source, story, and body, a snippet around the match, empty query; the shared reader-opening hook; morphological search by lemma, reading, part of speech, and word sequence (`食べました` → `食べる` / `食べた`, `いただきます` → `いただく`, search by reading), unknown words without morphological mode, no false substring matches (`食べ` does not find `食べ物`), highlighting and match reason in results, reindexing after editing a text, and an in-memory cache.
- **Morphological search:** the query is parsed by the same analyzer, the phrase is matched as a token sequence, and lemma/part of speech/entry come from JMdict; the text index is lazy and lives only in memory; cards are checked on the fly by `front`/`kanaForm`/`kanjiForm` (`食べました` → `食べる`, search by reading, `食べ` does not find `食べ物`, unknown words by exact spelling), the match reason is shown in “Cards” and global search, and substring search over other fields is preserved.
- **Script in study:** kana/kanji/both modes, fallback to the available form, forms in the selected script, and the `studyScript` setting.
- **Free browse:** the deck queue takes all cards in deck order, including suspended and unscheduled cards, and does not change the source order; entering via “Browse” on a deck page and on sets; browse has no ratings, progress, input, editing tools, or results screen; flipping, forward/backward navigation, `←`/`→`, Space, `S`, `Esc`; `rateCard`, `update`, and `trackWork` are not called.
- **System kana:** the deck flag, no limits, table/random order, editing/moving/deleting disabled, and an editor only for mnemonics and notes.
- **Card form:** “Kana spelling” without a toggle or sign strip, “Kanji spelling” on the right, reading below, no JLPT or frequency; the right column is open from the start for a new card of any template, shows empty states for a word without kanji and an empty phrase, and keeps the same DOM node when kanji or words appear.
- **Dropdowns:** a test forbids native `<select>` in source code; all lists use the `Select` component.
- **Global search:** a separate results page for cards and texts, empty states, card preview and editing, text reading, a system deck without editing; Ctrl+K focuses the sidebar field.
- **Kanji card:** kana-only readings with a sign popover, words with the kanji from “Word”/“Verb”/“Adjective” cards, deck selection, a square field, and blocking the “Kanji” template for a wrong word; when creating a kanji from a word the deck is empty and required, and only kanji decks are listed.
- **Words with kanji session:** building the queue from words/verbs/adjectives in panel order, excluding suspended and unrelated cards, `isNew` flags, reading and writing icons in the “Words with this kanji” block in card preview and in the kanji card row inside a deck (to the right of speech, before the character; a separator before the eye icon), inactive icons with no words or no launch provider without changing row width, launching the requested mode with the preview closing, no launch from the edit form, preserving `relatedKanji` in the unfinished-session snapshot, and restoring it after “Continue”.
- **Tooltips:** `TooltipLayer` removes the system `title` while showing, displays its own tooltip with a delay on hover and immediately on keyboard focus, does not show after mouse-click focus, hides on `Escape`, and restores `title`/`aria-describedby` after leave and unmount.
- **Landing:** matching main sections and unique IDs, presence of interactive blocks and absence of the old Zen section, and existence of all local assets and references.
- **Kanji reading types:** the KANJIDIC2 index, katakana and okurigana, on/kun/name, unknown reading, manual selection, preserving type on load; auto-filling readings for a new card (`願` → `がん`, `ねがう`, `ねがい`), updating untouched readings when changing kanji, and preserving manual edits and readings of an existing card.
- **Reading validation:** a warning after blur or a type change for a reading not present on the kanji; no warning for kanji outside the dictionary; correcting it removes the hint.
- **Word → kanji:** kanji cards in the right panel for a word, verb, and adjective, character order and deduplication, highlighting a missing card, creating from the form and from preview; deck selection when creating a kanji is limited to kanji decks and is not preselected.
- **Context menu:** copy selected text, cut, paste, and select all in fields.
- **Cards from text:** sentence from `WordHint` (base form, template, kana/kanji, reading, single kanji with on/kun readings), duplicate search by lemma/kana/spelling, filtering and grouping decks by template, protected decks, form prefill, empty note, no preselected deck, creating from the context menu in text and translation; for a phrase — selecting the highlighted phrase or sentence, empty note and no stored origin, filling the full-sentence translation, normalized duplicate search showing the existing card, and a manual mark after saving.
- **Phrase card:** the `phrase` template in the registry, filters, decks, CSV, and bulk template change; phrase, reading, natural/literal translation, politeness, situation, and expected response fields; the phrase reading is not filled automatically: the token hint is applied only by user choice, does not replace the phrase itself, and separates words with spaces without punctuation; empty form fields without example fillers; creation and editing in the form; multiline display in study and browse; on the study back side politeness and situation appear as separate “Label: value” lines, while the literal translation and expected response are hidden; creation from selected text without auto-filling the note; field normalization and no migration of old cards; previous templates do not break.
- **Phrase word breakdown:** `お疲れ様です` shows `お疲れ様` and `です` with reading and part of speech, particles and endings do not clutter the list (`飲みます` is one word, `勉強します` is one verb `勉強する`, `を` is hidden), `です` has no create-card action, an unknown word is clickable without an invented part of speech, parse caching, romaji and Cyrillic transcription, finding an existing card by lemma/forms preferring the user's own deck, opening preview and creating a card with prefill from the right panel of the form and preview; words are not linked to the phrase card or to the currently open card.
- **Text glosses:** creating through the selection context menu, a hidden eye when there are no glosses, blocking creation while the eye is off; storing lemma, part of speech, and JMdict entry, highlighting all forms of the word in their original spelling (`食べた` / `食べます` / `食べさせられた`), updating and removing by any form, separating homonyms and parts of speech, preferring exact and longer terms, unknown words by spelling, working in reading and translation modes, and normalizing old and new glosses.
- **App tour:** welcome, section highlighting, steps, skip, finish, and saving tour completion.
- **Electron saving and recovery:** atomic writes using `.tmp`, `.bak`, and direct writes when rename fails; a write error does not corrupt the previous version and persists across restarts; recovery from `.bak` preserving `.corrupt-*`; blocking on unrecoverable damage with the reason stored in `kotoba-recovery.json` and cleared after recovery; missing `content` with existing progress is blocked; reading legacy `kotoba-data.json`; corrupted settings do not block loading; `backupBeforeImport` with timestamps, name collisions, write errors, and rollback from the copy; auto-backups, keeping the last 7, `on-close`, schedule, and custom folder.

## Principles

1. Test behaviour, not internal details.
2. Each test captures one scenario and has a human-readable name.
3. Time and randomness are supplied explicitly (`now`; `shuffle` does not affect composition).
4. Unit tests have no network or filesystem; Electron integration tests work only with a temporary folder, do not touch user data, and clean up after themselves.
5. If a test catches disputed behaviour — first decide whether it is a bug or intended behaviour, and only then lock it in.

## Target coverage

- Critical modules (`srs`, `normalize`, `backup`, `trash`, `deck-ops`, `progress-ops`, `study`, `stats`, `answer-check`): **80%+**.
- Other logic: as it changes.
- Do not chase 100%: presentation functions and platform wrappers are more expensive to test than useful.

## What is not covered yet

- `storage.ts` — IndexedDB and localStorage; needs `fake-indexeddb` and a DOM environment.
- `tts.ts`, `updates.ts` — depend on the browser and network.
- Full launch of `electron/main.cjs` with a window, IPC, and dialogs — see the manual checklist below.
- The remaining React components and hooks — next stage.

## Next steps

1. **Components and hooks:** `useCardBrowserFilters`, `useDeckCardFilters`, trash panel.
2. **Storage:** `fake-indexeddb` for the web branch and data-part validation.
3. **Electron:** IPC contract automation and a launch smoke test.
4. **CI:** run `npm run check` on every push once workflow access is available.

## Manual Electron smoke test

A short checklist for platform scenarios that are expensive to automate. Run it on a copy of the data or after a backup.

- **Closing the window:** create or edit a card, close the window immediately, restart the app — the change is there; with `on-close` mode a `kotoba-auto-*.json` file appears in the backup folder.
- **Save error:** make the data folder unwritable, edit a card — a save error is visible; restore access and retry — data is saved and old files are not corrupted.
- **Recovery:** in a test data folder, corrupt `kotoba-content.json` while `.bak` exists — the app starts with recovered data and a `.corrupt-*` file sits next to it. Corrupt both files — the recovery screen appears with saving blocked.
- **File dialogs:** export and import a backup, choose a backup folder, cancel each dialog — cancelling does not change data or settings.
- **Installer:** install into a separate folder, check the shortcut and launch, update over the previous version — data and settings are preserved; uninstall the app.

## How to add a test

1. Find the module and its public behaviour.
2. Build data through factories rather than copying objects.
3. Check edge cases: empty data, missing fields, limits, and old state.
4. Run `npm test` — the new test should fail before implementation and pass after.
