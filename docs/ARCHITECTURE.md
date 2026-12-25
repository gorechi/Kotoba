# Kotoba architecture

This document records how the application is structured and the rules by which it changes. It exists so new features do not break old concepts or force the same work to be redone. When a decision changes, update the existing item rather than adding a contradictory one.

**Updated:** 2026-12-16.
**Related documents:** [BACKLOG.md](BACKLOG.md), [DESIGN.md](DESIGN.md), [TESTING.md](TESTING.md), [LOCALIZATION.md](LOCALIZATION.md).

## 1. Boundaries and principles

- Kotoba is a local desktop application. There is no server, account, or telemetry; data lives on the user's computer.
- Data matters more than convenience: migrations, imports, and backups must not lose progress. A load error is better than a save error.
- Layers are simple: React, one store, pure functions in `lib`. New libraries and abstractions are added only for a concrete task.
- Features are not added for their own sake. If a new function does not noticeably change the user's behaviour, it is not needed.
- One branch at a time, a 6-point budget, tests, and `npm run check` before merging. Rules are in [AGENTS.md](../AGENTS.md).

## 2. Runtime

- `electron/main.cjs` — main process: window, menu, update check, safe storage.
- `electron/preload.cjs` — narrow bridge between the renderer and main.
- Renderer — React + TypeScript + Vite. Entry point `src/main.tsx`, shell `src/App.tsx`.
- Installer build — electron-builder, NSIS, x64. The version is bumped on release; test builds get a suffix.

## 3. Layers

| Layer | Where | Responsibility |
|---|---|---|
| Shell | `src/App.tsx` | routing, session, search, tour, hotkeys, updates |
| Pages | `src/pages/` | screens and their local state (filters, modals, reader) |
| Components | `src/components/` | forms, cards, modals, fields, panels |
| Domain | `src/lib/` | pure functions: SRS, queues, forms, search, import, migrations, TTS |
| Data | `src/state/store.tsx` | the single store, `update`, autosave |
| Storage | `src/lib/storage.ts` | IndexedDB, data parts, backup |
| Reference data | `src/data/` | kana, kanji, part-of-speech dictionary, hints |

Rule: business logic does not live in JSX if it can be tested separately. A component may know about the store and `t`, but calculations live in `lib`.

## 4. Data

`AppData` is the single state document:

- `decks`, `cards` — decks and cards;
- `texts`, `stories` — text library and stories;
- `studySets` — user-defined study sets;
- `installedPacks` — installed reference packs;
- `trash` — trash;
- `history` — progress by day;
- `settings` — settings;
- `version` — data schema version.

### Card

`Card` is both a study unit and a lexical record. This is a deliberate decision:

- `template` defines the card shape (kana, kanji, word, verb, adjective);
- `front` is the main Japanese side, `kanaForm`/`kanjiForm` are additional spellings;
- `reading`, `meaning`, `note`, `mnemonic`, `tags` are shared fields;
- template-specific fields (`verbClass`, `verbForms`, `adjectiveClass`, `adjectiveForms`, `readings`) are valid only for that template;
- a card does not store its origin or link to a source text: no text ID, title, sentence, position, or quote; a card lives separately from the text;
- a kanji reading may have type `on`, `kun`, or `nanori`; it is determined from KANJIDIC2 and can be corrected manually; when creating a new card, on/kun/name readings are filled from KANJIDIC2, while manual edits and existing cards are not overwritten;
- SRS (`srs`) belongs to the card, not to a word.

There is no separate “word” entity. Splitting Word/Card is done only if a real need appears: reverse cards, multiple directions for one record, or bulk phrases. That is a large migration, and it does not start without a separate decision.

### Deck

- `Deck.defaultTemplate` — template for new cards.
- `Deck.system` — system deck: composition and settings cannot be changed.
- `Deck.settings` — study overrides.
- Protection: `isProtectedDeck` checks `system`, and for old data also `builtin && defaultTemplate === 'kana'`. The second condition is compatibility, not a new concept.

### Invariants

- Identifiers are unique within their own arrays.
- `card.deckId` and `text.storyId` refer to existing records; dangling references are repaired on load.
- The system deck and its cards cannot be edited, deleted, or moved.
- Cards from protected decks do not enter other decks.
- Progress is not lost during migration, import, or deletion: deletion goes to the trash.
- `version` describes the schema, not the application version.

## 5. State and saving

- One `StoreProvider`; components read `data` and change it through `update((current) => next)`.
- The store splits data into parts (`content`, `progress`, `settings`, `session`) and saves only changed parts.
- Progress is saved lazily (around 5 seconds); critical changes are saved immediately; `flush` is called on close.
- The active session snapshot (`AppData.activeSession`) is sent by `Session.tsx` to `setActiveSession` after every transition; the store immediately writes the separate `session` part synchronously (`kotoba-session.json` in Electron, without `.bak`), and normal completion writes `null`. `resolveSavedSession` validates the snapshot against current cards and decks.
- IndexedDB is the primary storage; there is a synchronous fallback path and an emergency copy.
- On load, data passes through `normalizeData`: types, gaps, built-in decks, old formats. Normalization is idempotent.
- `replaceData` is used by import and recovery; it also passes through normalization.
- Free browse does not call `setActiveSession` and does not overwrite the saved study session.

What is absent and not needed for now: an external state manager, a normalized entity cache, React Query, and server synchronization.

## 6. Routes and overlays

- `Route` is a tagged union in `src/types.ts`; `App.tsx` selects a page by `route.name`.
- `Shell` owns the route, active session, search query, tour, and dialogs.
- `returnTo` is a single-level return for focused scenarios (for example, a card from “Problems”); there is no full navigation history.
- Card preview and editing, as well as the text reader, are local page state rather than separate routes. This is deliberate: an overlay should not survive leaving the page.
- `TooltipLayer` (`src/components/TooltipLayer.tsx`) is a unified tooltip layer instead of the system `title`: it intercepts hover and keyboard focus on elements with `title`, temporarily moves the text into its own `app-tooltip` with `aria-describedby`, restores `title` after leave, and positions the tooltip near window edges. Styles — `src/styles/tooltip.css`.
- If the reader gets a third entry point (phrases, translations), opening a text is moved into a shared hook or route.

## 7. Search, filters, and navigation

These are three different tools, and they must not be mixed:

- **Navigation** — the sidebar: application sections.
- **Global search** — the “Search” field in the sidebar: searches card and text content and opens a separate results page.
- **“Cards” filters** — a working tool of the section: deck, template, status, tags, sorting, bulk actions.

Search results:

- cards are searched by word, kana/kanji, reading, translation, note, mnemonic, and tags; for a Japanese query, card forms are additionally compared by lemma, reading, and part of speech (`searchCardsMorphology`), without a separate index or cache — the check happens on the fly across card forms; normal substring search over other fields is preserved;
- texts — by title, source, story, and body; for a Japanese query, the body is searched morphologically by lemma, reading, and part of speech (`src/lib/morphology-search.ts`), while unknown queries and service fields remain normal text search;
- a morphological match shows the reason (“found by lemma …”) and highlights the fragment in the results; the text token/lemma index is cached in memory by version and body and rebuilt after editing;
- cards can be previewed and, if the deck is not a system deck, edited;
- a text opens in reader form, and going back returns to the results.

The query is stored in `App`; navigating to another section clears it. `Ctrl+K` focuses the field.

## 8. Card templates

A template is a card shape, not a separate entity. Current templates:

| Template | User-defined | Japanese side | Readings | Generated forms |
|---|---|---|---|---|
| `kana` | no, system | kana | no | no |
| `kanji` | yes | kanji | list of kana + transcription | no |
| `word` | yes | word, kana and kanji | one reading | no |
| `verb` | yes | word, kana and kanji | one reading | verb forms |
| `adjective` | yes | word, kana and kanji | one reading | adjective forms |
| `phrase` | yes | whole phrase | one reading | no |

The phrase card stores the phrase itself, reading, natural translation, note, and tags in the existing fields `front`, `reading`, `meaning`, `note`, and `tags`, and stores literal translation, situation, expected response, and politeness in the additional fields `literal`, `situation`, `expectedResponse`, and `politeness`. Old cards are not migrated; when creating from text via “Create phrase”, the note stays empty and the card origin is not stored.

Rule for adding a template: update the type, form, display, search, normalization, CSV, and tests. Template capabilities (which fields, forms, checks, and connections apply) live in the `CARD_TEMPLATE_CAPABILITIES` registry in `src/lib/card-templates.ts`; lists of user templates and CSV import fields are derived from it. The next step is merging form branches into this registry.

### CSV import

- `CsvImport.tsx` builds mapping fields from template capabilities, decodes bytes through `decodeDelimitedBytes`/`detectTextEncoding` from `src/lib/delimited.ts` (UTF-8, UTF-16 with BOM, Windows-1251, Shift-JIS/CP932, EUC-JP), and stores the selected encoding next to the delimiter.
- Duplicate search uses `findDuplicateMatches` from `src/lib/duplicates.ts` across the whole collection and previously parsed file rows; the result is asynchronous, cached by the cards array and file/mapping signature, and stale requests are cancelled.
- On update, `applyUpdate` touches only mapped non-empty fields, preserves ID/SRS/order and unmapped data; the template changes only with an explicit checkbox, and tags/readings/observed forms support merge and replace. Change preview uses the same calculation.
- `src/lib/csv-fields.ts` is the unified list of import fields by template capabilities. `src/lib/csv-mapping.ts` normalizes headers, matches them against header aliases, conservatively detects the header row, and builds an order-based column hint. Manual mapping is not overwritten when changing the template.
- `src/lib/csv-autofill.ts` asynchronously fills missing readings, spellings, and classes through `analyzeWordHint`/the dictionary, `phraseReadingKana`, and `transcribe` according to `defaultTranscription`; the result is cached by file and mapping signature, explicit CSV cells take priority, and KANJIDIC2 rules remain for kanji.
- `src/lib/import-undo.ts` stores a single module-level `AppData` snapshot before the latest import (backup or CSV) and shares it through `useSyncExternalStore`; `BackupPanel` and `CsvImport` share the snapshot, and `replaceData` returns all data at once.
- `src/lib/csv-validation.ts` validates a row before building a card: it returns blocking errors and soft warnings separately, parses the kanji reading list, and checks enum fields and form format. `buildCard` stores row errors and warnings without overriding `normalizeImported`.
- The `CsvImport` preview memoizes rows with search text, filters and paginates them 20 at a time, totals new/duplicate/error rows, and plans actions according to the selected duplicate action. The full list is not rendered at once.
- Clipboard paste becomes UTF-8 bytes and goes through the same `decodeDelimitedBytes`/`parseDelimited` as files. The multi-file queue stores bytes, row count, status, settings, and mapping for each item; the active item is synchronized with the form, while pending items receive shared settings when added or via the “Apply to all” button. Import always processes one file at a time, opening the next pending file after confirmation.

### Deck transfer

- `src/lib/deck-transfer.ts`: `parseDeckTransfer` normalizes the file and counts damaged cards; `findDeckTransferDuplicates` finds duplicates through `findDuplicateMatches`; `applyDeckTransferImport` applies card selection, the new/existing deck mode, and the duplicate action (`skip`/`update`/`add`). Updating preserves ID, deck, order, SRS, and creation date of an existing card; new cards get new IDs and `freshSrs()`. Protected decks are rejected, and settings of an existing deck are not changed.
- `src/lib/progress-ops.ts`: `rateCardData` and `undoRatingData` are pure rating and undo operations with a `RatingUndo` snapshot; `resetAllProgress`, `resetDeckProgress`, and `resetCardsProgress` reset SRS without side effects. The store and “Cards” use these functions, and tests lock in the invariants.
- `src/lib/csv-import-utils.ts` — pure parsing and merging of CSV fields, row counting, and queue/preview types; the import UI is split into `CsvPreview`, `ImportQueuePanel`, and `ImportNotice`. `src/lib/import-undo.ts` hands out the undo snapshot once via `takeImportSnapshot`.
- `src/lib/csv-export.ts` builds CSV with UTF-8 BOM: columns depend on the templates in the set, values are escaped according to RFC 4180, word-like cards get import-compatible `front`/`kanaForm`/`kanjiForm`, kanji readings are written as `kana:type; …`, and forms as `key=value; …`. `CsvExportPanel` in “Data → Backups” uses `window.kotoba.exportText` (IPC `data:export-text`, raw text through a save dialog) or browser download.
- `Session` is split into `SessionAnswerBody` and `SessionDoneScreen` with shared rating constants; card-form readings are moved into `useCardFormReadings` and `card-form/readings.ts`.
- `DeckTransferPanel` shows a preview with distribution by template, card checkboxes, an “all / new only” choice, target mode, and duplicate action; duplicate search is asynchronous with cancellation of stale requests.

### Words with kanji session

- `src/lib/kanji-study.ts`: `buildKanjiWordsQueue(cards, kanji)` takes `linkedWordsForKanji`, excludes suspended cards, and turns them into `QueueItem`s in right-panel order; deck limits and session size are not applied.
- `src/lib/study-launch.tsx` — `KanjiStudyProvider`/`useKanjiWordsStudy` context; `App.tsx` passes session launch into it, so buttons in `CardForm` work from anywhere without passing callbacks through pages.
- `CardPreview` shows two icons in the “Words with this kanji” block header: the book starts `reading`, the pencil starts `writing`; after a successful launch the preview closes. Without non-suspended words or a launch provider, the icons are inactive. The edit form (`CardForm`/`KanjiCardSections`) does not contain these actions. The session gets the `title` “Words with {kanji}” and `relatedKanji`; this field is saved in `SavedSession` and restored by “Continue”. `restartItems` for such a session rebuilds words with the same kanji.
- `DeckDetail` uses `studyableKanjiSet(cards)` and `useKanjiWordsStudy` in the kanji card row: reading/writing icons sit right after the speech button (inactive without words or launch, but they still take up space), and a vertical separator is added before the eye preview icon in `.row-actions`.

### Kanji without cards

- `src/lib/unknown-kanji.ts`: `buildUnknownKanjiIndex(cards)` collects kanji from `kanjiForm || front` of word-like cards (word, verb, adjective), excludes characters that already have a kanji card in any deck, groups words by character, sorts characters by word count and first appearance, and sorts examples from shorter words to longer ones. Returns `entries` and `unknownByCard` for fast checks; stores nothing in `AppData`.
- `src/pages/UnknownKanji.tsx` — lazy screen for the `unknownKanji` route: a summary with a semi-transparent watermark character, a list, a words modal (`Modal`), and card preview. Creating a kanji uses the shared `CardForm` with `deckTemplates={['kanji']}` and `allowedTemplates={['kanji']}`; deck selection is empty and required.
- `Decks.tsx` builds the index only on the `kanji` tab and shows a banner link to the `unknownKanji` route if there is at least one character. In `Sidebar`, the route belongs to the active “Decks” section.

### Dictionary readings

- `src/data/dictionary/readings.json` — reverse index “entry ID → readings”: pairs `[kana, common_form]`, common forms first; search markers `sk` are not included. The file is loaded lazily and only when reading hints are needed.
- `lookupDictionaryReadings` / `lookupDictionaryReadingsSync` in `pos-dictionary.ts` collect readings across all common variants of a word, merge duplicates, put common readings first, and mark `usuallyKana`. For a kana word, only its own spelling is returned; rare homonymous readings are not mixed in.
- `CardForm` shows hints through `useReadingSuggestions` for new word-like cards if the word contains kanji. A hint does not change fields on its own: clicking fills “Kana spelling” and “Reading” in the current transcription. `usuallyKana` is shown as a separate marker, and the word spelling is not rewritten. If there is no exact dictionary entry but `analyzeWordHint` recovered another lemma and form reading (for example, `優しさ` → `やさしさ`), the reading comes from token analysis (`lookupDerivedReading`). An unknown word without a lemma leaves the reading empty.

### Furigana

- `src/lib/furigana.ts` distributes a reading across kanji parts: kana in the spelling serves as an anchor, and a reading before it belongs to the previous kanji part. If the anchors do not line up, `null` is returned — the reading is shown beside rather than above the kanji. For cards, the reading comes from the card (kana form, kanji readings, kana in `reading`), and for text tokens from the kuromoji or dictionary reading.
- `FuriganaText` renders the reading via `::before` with `data-furigana`, so `textContent` and selection offsets in the reader do not change. For arbitrary text, `GlossText`/`TextReader` walk tokens and add furigana only to words with kanji.
- `src/lib/glosses.ts` stores lemma, part of speech, and JMdict entry for glosses (`lemma`, `pos`, `entryId`, `variantIds`, `kinds`), but displays the original spelling of the fragment. `findGlossMatches` searches known words by tokens and entry, and unknown words by exact string; exact and longer matches take priority, and homonyms with different entries or parts of speech are not mixed. Glosses work in reading and translation through the shared `GlossText`.
- `Settings.furigana`: `off` (default), `button`, or `always`. In `button` mode, a toggle is available in the session, card preview, and reader; in `always` mode readings are visible immediately. The setting does not change card or text data.
- `Settings.furiganaUnknownOnly` (default `false`): when enabled, furigana is shown only above segments containing unknown kanji. It is a display filter on top of `Settings.furigana`, built from `buildKnownCharacterIndex(data.cards, now)` / `isCharacterKnown` (the same green kana-map criterion as “Known characters”). `FuriganaText` keeps hidden readings in the DOM with `is-hidden`, so `textContent` and selection offsets stay unchanged; session readings hide the whole word’s reading only when all its kanji are known.

### Typed answer input in reading

Typed answer input is not a third `StudyMode` but an optional layer over the “Reading” session (`settings.readingInput`, keyboard icon in the header). Checking is extracted into `src/lib/answer-check.ts`: it builds targets by template, converts romaji, kana, and Cyrillic to hiragana, normalizes long vowels, punctuation, and spaces, and distinguishes an exact answer from “almost correct” with one typo. The SRS rating is set automatically (correct — “Good”, otherwise — “Again”) with manual correction available; input stats are stored in `DayStat.input` and counted as a separate category alongside reading and writing.

### Free browse

`Session` accepts the `browse` flag: in this mode the same card faces and flip are reused, but ratings, answer input, mnemonics, editing, suspending, progress, and the results screen are disabled. `buildBrowseQueue` in `src/lib/study.ts` collects all deck cards in deck order without touching the source array; a custom-set selection is built through `buildCustomStudyQueue`. `useBrowseShortcuts` adds `←` / `→` and does not intercept keys in fields and modals. `App` stores browse in the same active-session state with the `browse` flag, so leaving returns to the original route. SRS, history, stats, streak, and `trackWork` do not change: `rateCard` and `update` are not called in this mode.

### Reader and word analysis

- `src/lib/analysis/text-tokens.ts` parses text through kuromoji and groups word forms (`surface`, `base`, `reading`, `start`, `end`). Particles and punctuation are not clickable; function nouns and copulas are not glued to a word. The result is cached by version, and long texts go to a Web Worker; if the analyzer is unavailable, a fallback split via `Intl.Segmenter` remains.
- `WordHint` is a shared hint for the reader and translation workspace: part of speech, lemma, and classes come from JMdict (`pos-dictionary`), form reading and inflected form from contextual kuromoji analysis, and single kanji from KANJIDIC2. The hint is not shown in the card editor: the fields already contain the necessary data.
- `src/lib/analysis/template-match.ts` checks a word against a template. Verb, adjective, and kanji mismatches stay blocking for forms and show a warning; the `word` template never blocks and returns a quiet `suggestion` only for an unambiguous dictionary verb or adjective/na-adjective. Ambiguous words, nouns, other parts of speech, and unknown words produce no suggestion.
- `src/lib/text-card.ts` builds `TextCardProposal` from `WordHint`: template and base form by part of speech, kana spelling and reading, on/kun readings for a single kanji. It also searches existing cards by lemma, kana, and spelling, and groups suitable decks by `defaultTemplate`; protected decks are not offered. The card is created through the regular form with prefill and explicit deck selection; the note is not filled automatically.
- `src/lib/duplicates.ts` compares dictionary-known words by dictionary entry (`lookupWordIdentity`), reading, and part of speech when creating a card, and unknown words by exact forms. Forms of the same word count as a duplicate, homonyms with different meanings do not; the `duplicateAction` setting and existing-cards dialog remain shared.
- `src/lib/phrase-breakdown.ts` breaks a phrase into words for the right panel of the form and preview: surface, lemma, kana and transcribed reading, part of speech, and card proposal. Endings and function parts are glued to the word, particles are hidden; “です” after a noun or interjection remains a separate token without a create-card proposal. Unknown words do not get an invented part of speech but remain clickable for card creation. Breakdown is cached by text and transcription, and cards are searched by forms and lemma through `findDuplicateCards`, preferring the user's own deck. In the form and preview the panel is shown for a phrase and for the multi-word “Word” template; for an ordinary word the right side keeps kanji.
- `Select` supports `optgroup`: option groups are rendered with a label and a visual separator.
- Automatic underlines in the reader are built on token boundaries so that a card does not cut a word. `buildTextMarks` first looks for exact matches, then uses the deinflector and dictionary lemma of the token (JMdict, synchronous lookup after `preloadPosDictionary`, per-text cache). Particles and function words are not connected through the dictionary; if several cards match, all are returned. Manual glosses remain higher priority than automatic marks.

## 9. Migrations

Currently:

- `AppData.version = 3`;
- `normalizeData` repairs and normalizes types on every load;
- after normalization, `migrateData` from `src/lib/migrations.ts` brings data to the current version;
- `v1 → v2` — an old format without some fields, repaired by normalization;
- `v2 → v3` — one-time template repair by date and conversion of user kana cards into words with a kana form.

Policy:

- a structural data change gets a migration step with a version and bumps `DATA_VERSION`;
- normalization remains for types, gaps, and garbage, not for format history;
- old steps are not removed while users with the old version exist;
- every migration is covered by an old-JSON fixture and a check that progress is preserved;
- the schema version is bumped once per change, not per feature.

## 10. Invariants and mutations

- `update` is a free setter, but dangerous operations go through `lib`:
  - `card-ops.ts`: `isProtectedCard`, `canEditCard`, `moveCards` — check protected decks and cards;
  - `trash.ts`: deleting cards and decks does not touch system ones;
  - `deck-ops.ts`: merging decks is forbidden for protected ones;
  - `CardForm` refuses to save a card of a system deck.
- UI checks remain as hints and blocks, but data is protected by `lib`.
- Other mutations still live in components; as the number of paths grows, they should move to similar functions.

## 11. Tests and quality control

- `npm run check` — types and all Vitest tests (jsdom for components).
- `npm run build` — mandatory check before merging.
- New features are covered by acceptance-scenario tests; infrastructure (jsdom, `fake-indexeddb`) is part of the feature.
- UI and CSS are additionally checked with a browser smoke test.
- Code review is a full inventory, not just a diff; rules are in [AGENTS.md](../AGENTS.md).

## 12. What to add for a new feature

1. Define the concept: what it is, what it is not, where it opens from, and what states the result has.
2. Decide whether data changes. If yes — a migration and fixtures.
3. Check whether the feature duplicates an existing tool (navigation, search, filter).
4. Move calculations into `lib`, leave rendering in the component.
5. Add tests, documentation, and a backlog entry.
6. Run `npm run check`, `npm run build`, and a smoke test.

## 13. Known debt

| Debt | Risk | Plan |
|---|---|---|
| `Card` combines lexicon, template, and study unit | medium | capabilities registry is ready; Word/Card only if necessary |
| `CardForm` is still large: fields and template branches | low | readings are extracted into `useCardFormReadings`; split fields as it grows |
| `CsvImport` remains large after extracting preview, queue, and notice | low | extract mapping and settings in parts with future changes |
| `Session` holds the session scenario, although the flip and results are already extracted | low | split session state when new modes appear |
| `store` combines state and saving | medium | ratings and progress reset are extracted into `progress-ops`; extract saving into a hook as it grows |
| Migrations without versions | closed | version chain and fixtures in `migrations.ts` |
| Invariants in the UI | partially closed: moving, deletion, ratings, progress reset, and card form are protected in `lib` | remaining mutations as it grows |
| Text search and opening the reader | closed | `text-search.ts` and shared `useOpenText` |
| `App.tsx` mixes many responsibilities | low | extract hooks as it grows |

## 14. Decision log

| Date | Decision | Reason |
|---|---|---|
| 2026-12-13 | The card remains the study unit; there is no separate “word” entity | preserves data and compatibility; revisit for reverse cards or bulk phrases |
| 2026-12-13 | Search is a separate content page, not a “Cards” filter | three attempts showed that navigation, filter, and search are different tasks |
| 2026-12-13 | Deck protection is `Deck.system`; the old kana condition is compatibility only | one flag instead of two concepts |
| 2026-12-13 | New structural data changes only through versioned migrations | user data matters more than speed |
| 2026-12-13 | Template capabilities live in a registry, not in per-component conditions | adding a template should not touch a dozen files |
| 2026-12-13 | Data schema version is 3; structural changes only through `migrations.ts` | old migrations must not run forever |
| 2026-12-13 | Moving and deleting cards are protected in `lib`, not only in UI | a new feature must not bypass system decks |
| 2026-12-13 | Text search and opening the reader are extracted to `lib` and a shared hook | a third entry into the reader must not duplicate state |
| 2026-12-14 | Kanji reading type is determined from KANJIDIC2; the `type` field is optional | no need to guess on/kun manually; old data is valid |
| 2026-12-14 | Typed answer input is a toggle icon in the reading session, not a third mode; stats in `DayStat.input` | preserves the familiar “Reading” and “Writing” and separates honest input accuracy |
| 2026-12-15 | Cards from text are built in `lib/text-card.ts`, the deck is not preselected, the note is not filled, and no back-link to text is created | text is the source, a card is a deliberate user action, and the note belongs only to the user |
| 2026-12-15 | Decks for a word are filtered and grouped by `Deck.defaultTemplate` | the template defines card compatibility, while the choice stays with the user |
| 2026-12-15 | Automatic text marks use both the deinflector and the token's dictionary lemma | the dictionary is more reliable on irregular forms, while the deinflector remains a fallback and does not break old cards |
| 2026-12-15 | Dictionary readings are a separate reverse index `readings.json`; the user chooses a reading in the form | frequency and readings are needed for hints, not for silently replacing card fields |
| 2026-12-16 | Furigana is rendered by a CSS pseudo-element from `data-furigana`, not with `<rt>` text | does not break `textContent`, search, selection, or offsets in the reader |
| 2026-12-16 | Dictionary-known word duplicates are compared by JMdict entry, reading, and part of speech; unknown words by forms | inflected forms of one word are caught, while homonyms such as `はし` are not merged |
| 2026-12-16 | Word glosses are stored by lemma and JMdict entry, while the original form is shown in the text | one gloss highlights all forms of a word without mixing homonyms; old glosses without metadata are filled from tokens |
| 2026-12-16 | Morphological text search uses lemma, reading, and part of speech for known queries, while ordinary text search remains for unknown words and metadata | search finds inflected forms without false substring matches; cards are connected as a separate step |
| 2026-12-16 | Cards are searched morphologically on the fly by `front`/`kanaForm`/`kanjiForm` forms, without a separate index or cache | a dictionary lookup per query is enough for a couple of thousand short cards; less code and nothing to invalidate |
| 2026-12-16 | A phrase is a separate template with contextual fields and multiline display, but without a separate entity or migration | a “Word” with long text reads poorly in study; phrases get their own fields and other templates do not change |
| 2026-12-23 | Large screens are split without behaviour changes: `CsvPreview`/`ImportQueuePanel`/`ImportNotice`, `SessionAnswerBody`/`SessionDoneScreen`, `useCardFormReadings`, `progress-ops`; import undo takes a snapshot via `takeImportSnapshot` | new features are cheaper, and dangerous operations and pure calculations are tested separately from JSX and the store |
| 2026-12-23 | CSV export builds columns from the set's templates, writes UTF-8 BOM, and is compatible with import headers; `lastDeckId` is stored as an optional settings field only for direct deck study | export can be imported back without losing fields, and “Continue” does not require history or create pressure |
| 2026-12-23 | An unfinished session is stored in the separate `session` part and written synchronously after every transition; `lastDeckId` is replaced by an `activeSession` snapshot | closing, crashing, or restarting does not lose the session position, and a separate small file without `.bak` does not create noticeable disk load |
