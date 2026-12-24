# Kotoba backlog

A working document for discussion and prioritization. Here we record not only “what to do” but also decisions: what we take on, what we postpone, and what we consciously decide not to do.

- **Updated:** 2026-12-23
- **Current version:** 1.16.2
- **Sources:** `docs/IMPROVEMENTS.md`, feature discussions, analysis of similar apps, and external review.

Statuses:

- `ready` — can be taken into work;
- `explore` — needs a prototype or clarification;
- `later` — deep backlog, not now;
- `limb` — limbo: not doing; a place outside the roadmap, emptiness, and oblivion.

- **Currently in progress:** no active branch. Version 1.16.2: advanced CSV/TSV and deck JSON import, kanji-without-cards overview, free browse, CSV card export, full unfinished-session restore, studying words with kanji from preview and the deck row, app-style tooltips.

---

## Active backlog

Sections are ordered by priority: first what gives more value and novelty, then cosmetics. Dependent tickets sit after their prerequisites. Numbers are stable identifiers, not order.


### 56. Furigana for unknown kanji only `furigana-known-only`

Currently `Settings.furigana` has three modes: `off`, `button`, `always`. In `always` mode, readings are shown above all kanji, even those the user already knows. We want a soft toggle so hints gradually disappear as characters are learned.

- **Status:** `ready`.
- **Depends on:** `furigana`, `known-characters`, and the kana map in `main`.
- **Complexity:** S–M.
- **Decision:** active backlog. The user wants exactly this toggle in settings: gradually reducing hints is a good calm incentive.
- **Currently:**
  - `FuriganaText` and `buildFurigana` show readings above all kanji of a text/word;
  - `Settings.furigana` switches between `off`, `button`, `always`;
  - `known-characters.ts` already builds the known-character index (`buildKnownCharacterIndex`, `isCharacterKnown`) — the same “character is learned” criterion used in “Known characters”;
  - there is no separate “unknown only” toggle in settings.
- **What to do:**
  - add a separate boolean toggle in settings (an optional `Settings` field, default `false`), for example “Show furigana only above unknown kanji”;
  - when the toggle is enabled, show readings only above those kanji/segments that contain at least one unlearned character; do not draw readings above learned kanji;
  - use `buildKnownCharacterIndex(data.cards, now)` and `isCharacterKnown`; recalculate the index when the collection or card learning changes so hints disappear immediately after a character becomes learned;
  - support the rule in `FuriganaText` and in token rendering in the reader/translation, keeping `textContent` and selection offsets unchanged;
  - the toggle must work on top of the selected `off`/`button`/`always` mode; in `off` it does not enable furigana by itself, only sets a filter for cases where furigana should be shown.
- **What to consider:**
  - do not change card data or remove readings — this is display only;
  - by default behaviour is completely unchanged;
  - a “known” kanji uses the same criterion as in `known-characters` (the kanji card is green on the kana map); do not invent a second list of “known” characters;
  - for a word with several kanji where some are known and some are not, the reading should stay where it is needed; for furigana over individual segments, hide only fully known segments;
  - do not touch kana and service signs;
  - check cards in study, `CardPreview`, the reader, and translation.
- **Acceptance criteria:**
  - with the toggle off, everything works as before;
  - with it on, there is no furigana above learned kanji and there is above unknown kanji;
  - after learning a kanji, its hint disappears without a manual reset;
  - the setting persists and does not break import/backup of old data.

### 60. Word study focus: reading or meaning `word-study-focus`

**Source:** article “How to learn kanji as part of words” (prostonihongo.ru): reading, meaning, and reproduction of a word are different skills, and one rating should not hide what exactly was forgotten.

Currently a word-like card in study shows the spelling, and there is one rating: it is unclear whether reading or meaning was tested. It is useful to change the focus of the check without creating separate cards and separate progress.

- **Status:** `ready`.
- **Depends on:** existing “Word”/“Verb”/“Adjective” templates, `Session`, and answer-check logic; requires no new stored links.
- **Complexity:** S–M.
- **Decision:** active backlog. The idea comes from the article; the user confirmed it is worth adding.
- **Currently:**
  - in reading mode the word is shown in full, and the back side immediately shows the reading and meaning; there is one rating;
  - “meaning → word” already exists in writing mode;
  - there is no choice of study focus for a session or card.
- **What to do:**
  - add a focus choice for word-like cards: “Reading” (remember how it is read), “Meaning” (remember what it means), “Mixed” (as now);
  - the focus is set for a session and, if needed, can be overridden for an individual card — settle the detail during design, do not overcomplicate;
  - one card and one shared SRS progress: focus only changes the front side/hint and what is checked;
  - in “Reading” focus, show meaning and note on the back; in “Meaning”, show reading as a reference;
  - default — “Mixed” and previous behaviour; do not change anything for kanji, phrases, and kana yet.
- **What to consider:**
  - do not create separate SRS progress, card copies, or note types;
  - an answer still updates the progress of the same card;
  - focus is not part of the card: do not change the template, fields, and data on import/backup;
  - switching focus does not reset or corrupt accumulated progress;
  - support `ru`, `en`, `es` and do not break keyboard navigation in the session.
- **Acceptance criteria:**
  - “Reading”, “Meaning”, and “Mixed” modes are available when studying a word;
  - in “Reading” the reading is checked, in “Meaning” the meaning, and the appropriate reference is visible on the back;
  - SRS progress stays single for the card, and switching modes does not reset it;
  - by default behaviour is unchanged, and old-version data and backups do not break.

### 4. New/review ratio `new-review-ratio`

Set how many new cards and reviews go into one session. For example, 5 new + 15 reviews.

- **Decision:** active backlog, as a session setting.
- **Status:** `ready`.
- **Complexity:** S.
- **What to consider:**
  - session size already exists; only a split by type is needed;
  - if fewer new cards are available, reviews fill the remaining space;
  - the setting should work together with display order.

### 5. Defer a hard card `defer-card`

A “Not now” or “Tomorrow” button: the card leaves the current session until the next day without an SRS penalty.

- **Decision:** active backlog.
- **Status:** `ready`.
- **Complexity:** S.
- **What to consider:**
  - do not confuse it with the “Again” rating: it recalculates the interval, while defer simply postpones;
  - a deferred card must not count as a mistake;
  - there should be a way to see deferred cards in the list.

### 7. Bulk field editing `bulk-edit`

Change tags, JLPT, and frequency for selected cards.

- **Decision:** active backlog.
- **Status:** `ready`.
- **Complexity:** M.
- **What to consider:**
  - bulk selection in the browser already exists — only an actions panel is needed;
  - operations: add/remove a tag, set JLPT, change frequency, suspend/restore;
  - a “N cards will be changed” preview before applying;
  - do not edit protected built-in deck cards;
  - undo of the last bulk operation would be very welcome.

### 9. Full keyboard navigation `keyboard-nav`

Control the app without a mouse, not only in the session and command palette.

- **Decision:** active backlog; useful for people working on a laptop.
- **Status:** `ready`.
- **Complexity:** M.
- **What to consider:**
  - hotkeys in the session, the command palette, and the shortcuts screen already exist;
  - add transitions between screens and work with lists and the card browser;
  - keyboard selection of cards for bulk actions;
  - visible focus on all interactive elements;
  - conflicts with input fields and with IME during Japanese input;
  - add new keys to the existing shortcuts screen.

### 12. Card and deck statistics `card-deck-stats`

Currently statistics show overall progress and breakdowns by day, and for a deck — only “learned / total”. We need a more detailed analysis: what happens in a specific deck and with a specific card.

- **Status:** `explore`.
- **Complexity:** M.
- **Decision:** active backlog, but first clarify the metric set and what of it actually exists in the data.
- **What already exists:**
  - overall statistics, heatmap, memory strength, streak, records, and forecast;
  - for a deck — only `learned / total`.
- **What to add:**
  - per deck: new, due, learned, average interval, mistakes, last activity;
  - per card: status, review count, mistakes, ease, interval, next review date, last answer, and last mistake;
  - navigation from a deck row to “Cards” with these metrics, sorting, and filtering.
- **What to consider:**
  - `SrsState` already has `reps`, `lapses`, `interval`, `ease`, `due`, `lastReviewed`, `lastMistakeAt`; separate counters for correct/incorrect answers and time per card do not exist — accuracy and time need new telemetry or an honest “we do not have this data yet”;
  - `history` is stored by day, without a per-deck breakdown, so accuracy and time for a specific deck are not available now; either add per-deck accounting or do not promise these metrics;
  - do not turn the page into a dashboard for the sake of a dashboard: the main thing is to help find problematic decks and cards;
  - do not duplicate the card browser: statistics should lead into it, not replace it;
  - everything is calculated locally, without a network.

### 31. JMdict detail layer and autofill `jmdict-detail-autofill`

Phase 4: entry-level meanings, senses, examples and links, translation autofill. A separate large feature after the current core is tested in practice.

- **Status:** `explore`.
- **Depends on:** `pos-dictionary` (in `main`) (test the core first).
- **Complexity:** L.
- **Decision:** active backlog, but do not start until the core is tested.
- **What to consider:**
  - 256 JSON partitions by entry ID, loaded only when opening a card or preview;
  - license CC BY-SA 4.0, attribution, and share-alike;
  - decide based on measurement: store only glosses or full senses;
  - do not choose a meaning silently: show several senses as a list;
  - do not load detail in lists, statistics, and study;
  - meaning autofill is a hint, the card remains editable;
  - technical details are in `src/lib/analysis/pos-dictionary.ts` and `scripts/build-pos-dictionary.mjs`.
- **Acceptance criteria:**
  - opening the `はし` card shows several meanings to choose from;
  - lists and study do not load detail.


### 26. Gently suggest a template for “Word” `word-template-hint`

Template checking currently works only for “Verb/Adjective/Kanji”. If a “Word” card is clearly a verb, show a calm suggestion to change the template without blocking saving.

- **Status:** `ready`.
- **Depends on:** `pos-dictionary` (in `main`).
- **Complexity:** S.
- **Decision:** active backlog.
- **What to consider:**
  - do not switch the template automatically;
  - do not suggest for ambiguous words without a list (`勉強` is a noun and a verb);
  - do not suggest for `other` and particles;
  - do not duplicate the existing warning in the verb and adjective templates;
  - the hint is quiet and disappears when the template changes.
- **Acceptance criteria:**
  - `食べる` in “Word” gets a “Verb” suggestion;
  - `赤` in “Word” remains without a suggestion.

### 29. Show word flags `word-flags`

Use flags already collected in core: `common`, `usuallyKana`, `arch`, `rare`, `col`, `sl`, `vulg`, `obs`, `dated`, `hist`, `hon`, `pol`, `derog`, `net-sl`, `joc`, `poem`, transitivity.

- **Status:** `ready`.
- **Depends on:** `pos-dictionary` (in `main`).
- **Complexity:** S.
- **Decision:** active backlog.
- **What to consider:**
  - “archaic” and “rare” are calm labels, not errors;
  - show `usuallyKana` as “usually written in kana” without rewriting the word;
  - show transitivity for verbs without breaking form generation;
  - show flags in the same hint as #19, do not make a separate screen;
  - do not show all flags at once: only the important ones for the card.
- **Acceptance criteria:**
  - `うららか` shows “usually kana”;
  - `食べる` shows “transitive”;
  - `あした` shows “common”.

### 30. Part-of-speech filter in the card browser `pos-filter`

Add a “noun / verb / adjective / adverb / other” filter and, possibly, a part-of-speech badge in the card row.

- **Status:** `explore`.
- **Depends on:** `pos-dictionary` (in `main`).
- **Complexity:** M.
- **Decision:** active backlog, but first a prototype on a large database.
- **What to consider:**
  - do not block the list while the dictionary loads;
  - cache part of speech by `front` or `card.id`;
  - ambiguous and unknown words in a separate group;
  - do not duplicate the existing template filter;
  - do not change card data.
- **Acceptance criteria:**
  - the filter works on a large database without noticeable freezing;
  - unknown words are not lost.

### 3. Bury related cards `bury-related-cards`

Do not show cards for the same kanji/word on the same day.

- **Decision:** active backlog, as another session setting.
- **Status:** `ready`.
- **Complexity:** S.
- **What to consider:**
  - in the model there is usually one card per word now, so the effect will become more noticeable after reverse cards or templates;
  - can group by `front`/kanji/deck;
  - should work both in a regular session and in Custom Study.

### 6. Vacation mode / streak freeze `vacation-mode`

Do not lose the streak during a break.

- **Decision:** active backlog, the idea is liked.
- **Status:** `ready`.
- **Complexity:** S–M.
- **What to consider:**
  - options: manual vacation mode or automatic freeze for N days;
  - the freeze must not hide real gaps forever;
  - statistics should show that the streak was frozen.

### 8. High-contrast theme `contrast-theme`

An additional theme for low-vision users.

- **Decision:** active backlog; this is cheap and useful accessibility.
- **Status:** `ready`.
- **Complexity:** S–M.
- **What to consider:**
  - themes are already built on CSS variables (`--bg`, `--text`, `--line`, `--accent`); one more set of values is needed;
  - changing colours is not enough: verify text, border, SRS badge, and chart contrast on all screens;
  - the theme selector already exists (`light` / `dark` / `system`) — a fourth option is added;
  - the high-contrast theme must not break the kana map and statistics tables.

### 10. Existing tag suggestions `tag-suggestions`

Improve the tag system: while typing, suggest existing tags instead of making the user remember the spelling.

- **Status:** `ready`.
- **Complexity:** S–M.
- **Decision:** active backlog.
- **What already exists:** in card and kanji forms, suggestions come from the current deck's tags and are filtered by input.
- **What to improve:**
  - in bulk tag adding on the “Cards” tab there are no suggestions — it is a plain text field there;
  - suggest tags from the whole database, not only the current deck; a sensible order is deck tags first, then the rest;
  - show frequent tags higher;
  - normalize case and spaces so pairs like “Food” and “food” do not appear;
  - remember recently used tags;
  - do not prevent entering a completely new tag;
  - Enter submission and clicking a suggestion must work the same way.

### 14. Interactive kana card tutorial `tutorial-kana-card`

Not a help article but a short interactive tutorial on a demo kana card: field highlighting and step-by-step actions. The user sees how to fill in the character, reading, and mnemonic, what preview looks like, and what happens on a rating during study.

- **Status:** `ready`.
- **Complexity:** S.
- **Decision:** active backlog, as a small feature.
- **What to consider:**
  - use a separate demo card and do not touch the user's progress, decks, and real data;
  - steps: open the card, explain fields, enter a meaning, add a mnemonic, save, open preview, flip and rate;
  - highlight real interface elements and, where possible, wait for user action rather than only showing text;
  - reuse the highlight mechanism from the existing tour, but do not mix it with the overview section tour;
  - provide “Back”, “Skip”, and relaunch from help;
  - keyboard and `aria` labels;
  - at the end, explicitly offer to delete the demo card or automatically roll back changes.

### 15. Interactive kanji card tutorial `tutorial-kanji-card`

The same format, but on a demo kanji card: readings, meaning, words with this kanji, mnemonic, preview, and study. It should show not only the fields but also how the card back side with readings and related words is built.

- **Status:** `ready`.
- **Complexity:** S.
- **Decision:** active backlog, as a small feature.
- **What to consider:**
  - a separate demo card, without writing to real decks and without changing SRS;
  - steps: create/open a card, fill in kanji and meaning, add readings, view words with this kanji, check preview, flip the card and rate;
  - do not duplicate teaching verb and adjective forms — here only the kanji card;
  - show how readings and words with this kanji are connected to the character itself using one clear example;
  - “Back”, “Skip”, relaunch, and keyboard;
  - at the end roll back demo data.

### 16. Interactive text reader tutorial `tutorial-text-reader`

A step-by-step interactive tutorial on a demo text: how to read, open translation, add glosses, and create a card from a word. Not an instruction but walking through a real scenario on an example.

- **Status:** `ready`.
- **Complexity:** S.
- **Decision:** active backlog, as a small feature.
- **What to consider:**
  - use a separate demo text, do not spoil the library, and do not create real cards without confirmation;
  - steps: open text, show underlines, open word translation, add a gloss, create a card from a word, choose deck and template, return to the text;
  - show tapping a word with part of speech and lemma, and creating a card from the base form;
  - show that a card is not created again for the same word;
  - highlight real elements and wait for user action rather than only paging through hints;
  - provide “Back”, “Skip”, and relaunch;
  - keyboard and careful rollback of demo text and demo cards.

### 13. Update the landing page for new features `landing-update`

The landing page (`docs/index.html` and `docs/ru/index.html`) shows an old picture of the application. We need to update the text and screenshots for card templates, verb and adjective forms, settings, and other changes.

- **Status:** `ready`.
- **Complexity:** S–M.
- **Decision:** active backlog, together with the nearest release.
- **What to consider:**
  - retake landing screenshots for the new card form, preview with forms, and settings;
  - show templates (kana, kanji, word, verb, adjective) and form generation without turning the landing into documentation;
  - show part-of-speech checking via the dictionary and protection from false forms; do not promise detail, translations, or senses;
  - do not promise features that do not exist yet: radicals, card statistics, and other backlog items;
  - check meta tags, OG images, alt texts, and download links;
  - keep a calm tone and the current structure; add new sections only if the feature is unclear without them;
  - check mobile layout and dark theme in screenshots;
  - update screenshots after UI stabilizes, not in the middle of edits;
  - as a separate step, document landing design principles in `docs/DESIGN.md`: tone, structure, typography, screenshots, and animations, so updates do not diverge.

---

## Deep backlog

### Reverse cards `reverse-cards`

Automatically ask “translation → Japanese” instead of the usual direction.

- **Status:** `later`.
- **Decision:** long-term backlog.
- **Complexity:** L.
- **What to consider:** a card direction model or a separate session mode is needed; progress must stay shared for both directions.

### Quiz mode / multiple choice `quiz-mode`

A quick check without full SRS: a question and several answer options.

- **Status:** `later`.
- **Decision:** needs design work; the idea sounds reasonable.
- **Complexity:** L.
- **What to consider:**
  - answer options can be collected from other cards in the deck;
  - need to decide whether the quiz affects SRS;
  - suitable for a quick warm-up, not replacing the main review.

### Listening `listening-mode`

A listening-only session without showing Japanese text.

- **Status:** `later`.
- **Decision:** the idea exists and can be done offline.
- **Complexity:** L.
- **What to consider:**
  - recorded audio is not required: the installed Japanese TTS voice can be used;
  - show the text only after answering;
  - if there is no Japanese voice, the mode is unavailable;
  - quality depends on the system voice.

### Shadowing `shadowing`

Record your own voice and compare it with a reference.

- **Status:** `later`.
- **Complexity:** L.
- **Decision:** the idea exists and is possible offline.
- **What to consider:**
  - recording through `MediaRecorder`/microphone, stored locally;
  - the reference is the same TTS voice;
  - microphone permission and storage space for recordings are needed;
  - mobile OSes will require separate permission work.

### Kanji components: radicals and phonetics `kanji-components`

Show what parts a kanji consists of: radical, phonetic, and other components. Link cards to a shared component registry and group by it.

- **Status:** `later`.
- **Decision:** long-term backlog. First study the topic and decide whether the breakdown is needed as a reference layer for a kanji card or as a separate topic to memorize.
- **Complexity:** L.
- **What to consider:**
  - a radical is a dictionary section and a role in a specific kanji, not just any part; a kanji has one radical, while it can have several components;
  - a phonetic is a component role that hints at on'yomi; there is no official finite list, and for jōyō there are hundreds of families, not 214;
  - do not store a component's name and meaning in every card: a shared component registry is needed, and a card references it;
  - on a card–component link, store the role (radical / phonetic / other), position, and reading hint;
  - do not link by “this character is already in the deck”: the registry must be independent of decks, accounting for variants `水`/`氵`, `人`/`亻`, `心`/`忄`;
  - radicals are a finite list (214 classical, 50–100 frequent for learning); phonetics are curated families, not “learn all of them”;
  - do not present “radical = meaning” as a rule: the hint is approximate;
  - filling is optional and with hints; a beginner must not be required to identify roles independently;
  - data and licenses: radicals and names are factual material, but specific datasets and phonetic families need verification (KANJIDIC2, KanjiVG, and similar);
  - open questions: reference layer or separate radical deck; MVP with components only, roles later; where to get phonetics.

### Nested decks and folders `nested-decks`

A hierarchy like “Japanese → Food → Restaurants”.

- **Status:** `later`.
- **Decision:** long-term backlog.
- **Complexity:** M–L.
- **What to consider:**
  - the deck model needs a `parentId`;
  - must not break built-in decks, protected decks, and existing links;
  - decide whether folders count in statistics and in deck selection for a session;
  - migration: all current decks stay at the top level.

### Global duplicate scan `duplicate-scan`

Search for duplicates not only during CSV import but across the whole database.

- **Status:** `later`.
- **Decision:** long-term backlog; after #27 it will become cheaper because lemma checking will exist.
- **Complexity:** S–M.
- **What to consider:**
  - currently duplicates are caught when creating a card by exact `front` and in CSV import preview;
  - the dictionary allows searching duplicates by lemma and reading, not only by spelling; #27 adds such checking on creation;
  - a separate screen or mode in the browser: groups of matches by lemma, reading, and exact spelling;
  - group actions: keep one, merge fields, suspend the others;
  - important not to show homonyms with different meanings as duplicates.

### One word with different meanings across decks `word-senses`

Currently a card is one meaning in one deck. If a word has several contextual meanings, you have to create several cards and re-enter the word, reading, forms, and links. Idea: a shared word entity with several meanings; each meaning lives in its own deck and shows its own translation.

- **Status:** `later`.
- **Decision:** deep backlog, the idea is worthwhile. Return after the current dictionary and text features are tested in practice; first evaluate cheap intermediate steps.
- **Complexity:** L. This is not a UI feature but a change to the data model, SRS, and every screen where a card is tied to a deck.
- **What it could be:**
  - shared part of a word: spelling, reading, template, class, forms, links to kanji, JLPT, frequency, observed forms;
  - meanings: translation, note, deck, tags, SRS, suspension;
  - in each deck the card shows only its own meaning;
  - in the editor — one word and a list of meanings; “add meaning” with deck selection.
- **Why this is not “one card in two decks”:**
  - different meanings must have different progress, otherwise answering one meaning closes the other;
  - therefore under the hood it is a group of cards for one word with shared fields, not one card with several `deckId`s;
  - SRS, statistics, trash, and the study queue remain at the meaning level.
- **What it will affect:**
  - the `Card`/`Deck` model and migration of 2000+ cards with backward compatibility;
  - SRS and statistics by meaning, deck counters, and session queue;
  - duplicates: different meanings of one word are not duplicates, identical ones are duplicates;
  - editor, preview, browser, search, and filters;
  - trash, export/import, and backups;
  - text glosses: one word in a text may refer to several meanings from different decks.
- **Open questions:**
  - can meanings have different templates or parts of speech (`勉強` — noun and verb), or is a word single-template;
  - can meanings have different readings (`生`); if yes, these are more likely different words rather than meanings of one;

  - can one meaning belong to several decks; if yes — progress per deck or per meaning;
  - what to do when editing a shared word: update all meanings with a warning;
  - deleting a meaning vs deleting a word;
  - how to show during study that a word has other meanings;
  - whether an explicit group mode is needed or linking cards by word is enough.
- **Relation to `note-types`:** in limbo there is a general idea of “note + several cards”. This is a special case: shared word + meanings by deck. If taking `word-senses`, decide whether it is note types in different clothes.
- **Relation to `word-forms`:** in active backlog there is a shared kana/kanji form of a word. That is a smaller step toward the same word-centric model.
- **Cheap steps before the large feature:**
  1. “Add meaning to another deck” from an existing card: open a form with prefilled word, reading, and forms, empty translation, and deck selection; create a separate card, optionally link by word.
  2. Show “N more meanings of this word in other decks” on the card and allow navigating to them.
  3. Only then — the shared word and meaning model.

### Weekly report `weekly-report`

A short summary: time, accuracy, new cards.

- **Status:** `later`.
- **Decision:** long-term backlog. We can definitely live without it.
- **Complexity:** S.
- **What to consider:**
  - the data is already in statistics; only a weekly summary is needed;
  - show it inside the app, without notifications or email;
  - no gamification or “goals” — just a calm summary.

### Font scale `font-scale`

Larger text for reading and accessibility.

- **Status:** `later`.
- **Decision:** long-term — needs a deliberate decision.
- **Complexity:** M–L.
- **What to consider:**
  - there is a risk of breaking the entire design: sizes, spacing, and grids are tied to current typography;
  - options: overall UI scale (zoom) or a separate size for card text;
  - for cards, the Japanese text and reading matter more than the whole UI;
  - check the kana map and statistics tables;
  - the high-contrast theme (see active backlog) does not replace scale; these are different things.

### macOS build `macos-build`

- **Status:** `later`.
- **Decision:** postponed.
- **Complexity:** M without signing, L with signing and notarization.
- **What is needed:** DMG/zip, `icon.icns`, mac config, macOS CI. Signing requires the Apple Developer Program and $99/year.
- **Why later:** there is no urgent need while the main user is on Windows.

### Linux build `linux-build`

- **Status:** `later`.
- **Decision:** postponed.
- **Complexity:** S–M.
- **What is needed:** AppImage/deb, icons, TTS and file dialog checks.
- **Why later:** first understand demand and close more important study features.

### Cloud backup `cloud-backup`

Restore data on another device without manually moving files.

- **Status:** `explore`: needed, but the how is still unclear.
- **Decision:** long-term backlog.
- **Complexity:** M.
- **What is needed:** provider and sign-in method, backup upload and download, list of copies with dates.
- **Open questions:**
  - own server, GitHub, Google Drive, Dropbox, or something else;
  - whether an app account is needed or someone else's storage is enough;
  - what to do if the user deleted the copy on the server;
  - how long to keep copies and how to show size.

### Full device synchronization `cloud-sync`

Progress and decks on all devices at once.

- **Status:** `later`.
- **Decision:** postponed, depends on cloud backup.
- **Complexity:** L.
- **What is needed:** `updatedAt` and tombstones on cards and decks, device identifier, merge rules, and conflict resolution.
- **Why later:** backup is “uploaded and restored”, while sync is continuous two-way exchange. Start with backup.

### Auto-update `auto-update`

Update the app without downloading the installer manually.

- **Status:** `later`.
- **Decision:** definitely long-term.
- **Complexity:** S–M.
- **Now:** the app only checks the latest GitHub release and opens the release page. There is no downloading or installation — visible in `electron/updates.cjs`.
- **What is needed:** `electron-updater` or equivalent, installer signing, update channel, and proper “update now / later” handling.
- **What to consider:** auto-update without a signature is a bad idea, and signing brings separate infrastructure.

### Version history and rollback `version-history`

Return to the data state before a series of edits.

- **Status:** `later`.
- **Decision:** long-term: there is something to the idea, but it is not fully clear yet.
- **Complexity:** M–L.
- **What it could be:** data snapshots before major operations — import, bulk editing, deck merge — with an ability to roll back.
- **What to consider:**
  - do not confuse with trash: trash restores individual cards, history restores the whole state;
  - automatic backups already exist, but they are not tied to user actions;
  - need to decide who it is for: a regular user or “what have I done” recovery;
  - keep only the latest N snapshots, otherwise data will bloat.

### Card OCR from an image `ocr-card-import`

Recognize Japanese text from an image and create a card.

- **Status:** `later`.
- **Decision:** deep backlog, next to the mobile app.
- **Complexity:** L–XL, depends on the mobile version.
- **Why not now:** there is no natural desktop scenario. The web, e-books, and documents can be copied; a paper book must first be photographed with a phone. OCR produces only Japanese text. The offline part-of-speech dictionary already exists and can suggest a lemma, reading, and template, but meanings without a detail layer (#31) are missing — translation would still be entered manually. Plus Tesseract is weak on manga, vertical text, and stylized fonts.
- **Where it will shine:** on a phone, where the camera is the main input method. Therefore it waits for `mobile-pwa`.
- **If we do it:**
  - offline through Tesseract.js/WASM with `jpn` and `jpn_vert` in the installer;
  - no LLM and no sending images to the cloud;
  - always show the result for manual correction;
  - show rows with confidence and let the user select the right one;
  - Tesseract and tessdata are Apache 2.0; attribution is needed in README.
- **Desktop alternative:** quick card creation from the clipboard — cheaper and covers most cases.

### Mobile app / PWA `mobile-pwa`

A mobile version of the app and installation from a browser.

- **Status:** `later`.
- **Decision:** postponed until cloud backup/sync.
- **Complexity:** XL.
- **What is needed:** mobile shell, local DB, OAuth, TTS, file dialogs.
- **What PWA is:** Progressive Web App — a site the browser allows installing as an app: an icon in the menu, a separate window without an address bar, and offline work via cache. It is not a native app and not a separate store app. For us this is the cheapest path to a mobile version, but it still requires responsive layout and local storage.
- **Mobile layout is included:** the app is desktop and offline, so a separate mobile layout “just in case” is not needed. It will be needed only together with PWA or a mobile build. The basic `responsive.css` already exists and helps in a narrow window.
- **Why later:** without sync, the mobile version will be a separate data island.

---

## Limbo

Limbo is not hell or purgatory, but a place outside everything. These features are deliberately left outside the roadmap.

### Reminders `reminders`

**Source:** `5.6`.

Local notifications at a chosen time.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** Kotoba is not about reminders and retention. We are not Duolingo and not an owl demanding that you come back. If a person does not want to study, they do not want to; that is their choice. The app is non-commercial, and we demand nothing from people.

### Cloze cards `cloze-cards`

Cards with blanks in sentences, like in Anki.

- **Status:** `limb`.
- **Decision:** not doing for now.
- **Reason:** we do not understand where to get a sentence database and what it should look like. A ready database is not mandatory — the user can enter their own sentences, and for kanji we can rely on word cards. But it is a separate content model and editor, so limbo for now.

### Card templates / note types `note-types`

Different card types from one note.

- **Status:** `limb`.
- **Decision:** not doing for now, but the explanation is worth keeping.
- **What it is:** in Anki a “note” stores fields (word, reading, translation, example), and templates create several cards from it: “word → translation” and “translation → word”. This avoids duplicating the same information and syncing edits.
- **Why limbo:** the current model “one card = one set of fields” is simpler and covers the main scenarios. Worth returning if reverse cards or complex direction sets appear.
- **Related:** `word-senses` in deep backlog is a special case for polysemy: shared word and different meanings by deck. `word-forms` in active backlog is a shared kana/kanji form; both ideas lead to a word-centric model.

### Stroke order `stroke-order`

Animation and diagram of kanji writing.

- **Status:** `limb`.
- **Decision:** not doing for now. Return if KanjiVG license terms are acceptable.
- **Reason:** a data source is needed. We cannot build the database ourselves, and using data without a license is not allowed.
- **Source:** [KanjiVG](https://kanjivg.tagaini.net/) — SVG files with stroke order, by Ulrich Apel and project contributors. License **CC BY-SA 3.0** (each SVG has a header with copyright and a license link).
- **What the license grants:**
  - data can be used free of charge, including in a commercial app;
  - can be changed and adapted (for example, converting SVG to JSON with stroke paths);
  - can be shared.
- **What it requires:**
  - **attribution:** credit the author, title, source link, and license — in the app and in README, in the `Fonts, data sources, and licenses` section;
  - **share-alike:** modified data (our JSON/adapted SVG) stays under CC BY-SA 3.0 or a compatible license;
  - **no additional restrictions:** cannot apply DRM to this data or add terms forbidding its reuse;
  - **no warranties:** quality and correctness of the data are at our risk.
- **What it does NOT require:**
  - opening the application source code: MIT code and KanjiVG data live separately. Simply shipping unmodified SVGs with the app is a “collection”, and the app's license does not extend to them;
  - paying, registering, or reporting to the author.
- **Practical plan if we decide to do it:**
  - store data in a separate folder and file, for example `src/data/kanjivg/`;
  - put `LICENSE-KANJIVG.txt` and `CREDITS.md` there;
  - add an “About” / “Sources” screen with a link to KanjiVG and the license;
  - explicitly state in README that KanjiVG data is distributed under CC BY-SA 3.0 and code under MIT;
  - do not embed the data in the common bundle without a license notice.
- **Main risk:** not legal but product — data weight (SVG for 10,000+ kanji), animation, and rendering quality. The license is solvable, and so is the size.

### Handwriting practice with mouse/finger `handwriting-practice`

Practice writing, not only recognition.

- **Status:** `limb`.
- **Decision:** not doing for now.
- **Reason:** depends on stroke-order data and requires a separate canvas editor. If we take KanjiVG, it can be built on top of it.

### Pitch accent `pitch-accent`

Show pitch accent for words.

- **Status:** `limb`.
- **Decision:** not doing for now.
- **Reason:** a reliable open dataset with coverage and a clear license is needed. Without it there is nothing to show. If a suitable source is found — we can return.

### Grammar with SRS `grammar-srs`

Grammar points in the Bunpro style.

- **Status:** `limb`.
- **Decision:** not doing for now.
- **Reason:** the main difficulty is not SRS but content: explanations, examples, and exercises are needed. There is no ready open dataset comparable to Bunpro. It is a separate large content project.

### Anki `.apkg` import `anki-import`

Migrate an existing Anki database.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** we do not touch commercial databases and their formats. Technically it is also a separate project: inside the archive are a SQLite database, media, note types, and templates that do not match our model. CSV is enough for transfer.

### Achievements `achievements`

Badges for streaks, 1000 reviews, N5, and similar.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** we do not understand why. A person either wants to study or does not — a medal does not change that. Motivation should be in the language itself, not in a reward for clicks.

### Study timer / Pomodoro `study-timer`

Work and rest on a timer during study.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** not needed. A session is already finite, and a timer only adds another layer of control.

### Daily quests `daily-quests`

“10 reviews”, “1 new deck”, and similar daily tasks.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** the same story as achievements and reminders: we do not turn study into a quest list and do not pressure the user.

### Custom accent palette `accent-palette`

A setting for the interface accent colour.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** technically it is simple, but it helps users spoil a carefully assembled interface. A beautiful palette is part of the product, not a playground.

### Backup encryption `backup-encryption`

A password for a backup.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** it is unclear who we are protecting against. If someone takes a backup and learns hiragana from someone else's mnemonics, that is more a reason to celebrate than a problem. The project is about community and sharing, not encryption from a neighbour.

### Deck sharing by link `deck-sharing`

Share a deck without a file.

- **Status:** `limb`.
- **Decision:** not doing.
- **Reason:** without the cloud no link exists, and the cloud is still in the deep backlog with an unclear shape. We can return to this only together with `cloud-backup`. JSON deck export already covers the basic scenario.

---

## Analysis summary

All groups from the initial list have been reviewed. From now on `docs/BACKLOG.md` lives as a working document: new ideas are added here, and decisions and reasons for rejection are recorded here as well.

---

## Removed from the backlog

Not doing because it already exists or no longer makes sense.

### Separate “Import cards” tab `csv-import-screen`

- **Status:** removed.
- **Reason:** a separate screen is not needed: “Data” already has “Words” and “Kanji” tabs, and the card template is selected directly in the import form. A new tab would add an extra step and duplicate the existing entry.

### Saved filters `saved-filters`

- **Status:** removed.
- **Reason:** filters already exist in the card browser and in a deck: deck, type, SRS status, tags, “with mnemonic only”, search, and sorting.
- **What would remain if needed:** remember the last filter set and save named sets. That is a small improvement, not a separate feature — can be returned to at any time.

### Mini reading library `reading-library`

- **Status:** removed.
- **Reason:** already implemented as the “Library” section and reader: the user uploads their own text, reads, writes translations, adds glosses, and creates cards from words. The remainder is split into items: automatic tokenization — #17, dictionary hints and cards from text — #18–#24, furigana — a separate item.

### Sentence mining `sentence-mining`

- **Status:** removed.
- **Reason:** the scenario “paste text, choose a word, and make a card” is already covered by “Library” and the reader; #18 improves template and base-form selection. Video and subtitles remain outside the product; a separate feature is not needed.

---

## Decision log

- **2026-11-17** — typed answer mode and kanji example speech moved to the active backlog. TTS autoplay — active backlog as `explore`. CSV card export — active backlog. Reminders — limbo. macOS, Linux, cloud sync, and mobile app — deep backlog.
- **2026-11-17** — cloze cards and card templates/note types — limbo. Reverse cards, quiz mode, listening, and shadowing — deep backlog. Bury related cards, new/review ratio, defer card, vacation mode, and flexible SRS intervals — active backlog.
- **2026-11-17** — stroke order, handwriting practice, pitch accent, furigana, radicals, and grammar with SRS — limbo due to data sources and licenses. Image OCR — active backlog as `explore`: offline via Tesseract.js is possible. Mini reading library — deep backlog. Sentence mining left for review.
- **2026-11-17** — furigana moved to deep backlog: cards already have readings, no third-party data needed. Sentence mining — limbo: the user sees no point. CC BY-SA 3.0 terms and a practical attribution plan added to the KanjiVG description.
- **2026-11-17** — organization: trash, deck merge/split, and bulk editing — active backlog. Nested decks and global duplicate search — deep backlog. Anki `.apkg` import — limbo: we do not touch commercial formats. Saved filters removed from the backlog — filters already exist.
- **2026-11-17** — motivation: weekly report — deep backlog. Achievements, study timer, and daily quests — limbo. Reminders stay in limbo, with a stronger reason: Kotoba does not retain the user or demand anything from them. Streak freeze is already in active backlog.
- **2026-11-17** — interface: high-contrast theme and keyboard navigation — active backlog. Font scale — deep backlog. PWA and mobile layout merged into one item `mobile-pwa`: a separate mobile layout without a mobile build is not required.
- **2026-11-17** — custom accent palette — limbo: a palette would let users spoil the design.
- **2026-11-17** — data: cloud backup — deep backlog as `explore`; full sync, auto-update, and version history — deep backlog. Backup encryption and deck sharing by link — limbo. The initial list has been fully reviewed.
- **2026-11-21** — implemented features removed from the backlog: trash with restore and retention setting, deck merge and split. Both merged into `main`.
- **2026-11-21** — rule established: if a branch implements a feature from the backlog, the feature is removed from the backlog when merging into `main`.
- **2026-11-21** — card OCR moved from active backlog to deep backlog, next to the mobile app: there is no natural desktop scenario, while on a phone the camera is the main input method. A cheaper alternative was proposed for desktop — creating a card from the clipboard.
- **2026-11-19** — added task `bulk-keep-selection`: on the “Cards” tab, do not reset selection after a bulk action so several operations can be performed in a row.
- **2026-11-19** — added task `tag-suggestions`: suggest existing tags, including in bulk adding on the “Cards” tab.
- **2026-11-23** — added large feature `interactive-tour`: an interactive app tour on first launch. Status `explore`: a scenario and prototype are needed first.
- **2026-11-23** — after merging TTS features, autoplay on flip and kanji example speech were removed from the active backlog; items renumbered.
- **2026-11-27** — `interactive-tour` implemented and merged into `main`; the item was removed from the backlog.
- **2026-12-11** — after core dictionary, items 22–31 were added to the active backlog: dictionary hints in text and translation, cards from text, form and gloss highlighting, readings, template for “Word”, duplicates by lemma, search by lemma, glosses, part-of-speech filter, and detail layer. #17–#20 updated: the dictionary provides lemmas and parts of speech, so #18 and #19 are no longer blocked by full tokenization.
- **2026-12-11** — `reading-library` and `sentence-mining` removed from the backlog: “Library” and the reader already cover text upload, reading, translation, glosses, and card creation. `furigana`, `duplicate-scan`, and OCR updated for the new dictionary: readings and lemmas now exist, but meanings without a detail layer do not.
- **2026-12-11** — added idea `word-senses`: one word with several meanings by deck. Progress stays at the meaning level; first cheap steps (add meaning to another deck, links between meanings), the large model later.
- **2026-12-12** — added idea `word-forms`: one word card with kana and kanji, “add kanji spelling” action, and merging duplicates by kana/lemma. This is a step toward a word-centric model, related to `word-senses` and `note-types`.
- **2026-12-12** — added idea `study-script`: study mode for kana, kanji, or both forms; depends on `word-forms`. The radical variant with removal of the “Word” template is described in #32 as a separate L branch.
- **2026-12-12** — for the radical variant the following scheme was chosen: separate kana signs are a system “Kana symbols” template hidden from the user; cards live in protected built-in container decks. Only mnemonics and notes can be changed; word, reading, template, deck, moving, and deletion are locked. The kana map is preserved, and user words live in “Word” with kana and kanji.
- **2026-12-12** — the system kana deck remains a regular deck but gets the `system`/`locked` flag; `isProtectedDeck` checks the flag rather than `defaultTemplate === 'kana'`. This decouples deck protection from the card template.
- **2026-12-12** — the system kana deck has no own limits: new cards, reviews, session size, and mode come from global settings. The exception is display order: “table order” / “random” (`sessionOrder`), so signs are learned in order and reviewed randomly. The rest of the deck settings panel is not shown.
- **2026-12-12** — `pos-dictionary` tested by the user, merged into `main` (`f91d03c`), branch deleted; item 21 removed from the backlog.
- **2026-12-12** — branch `card-model` started (L, 6/6): template unification, word with kana and kanji, system kana characters, study mode.
- **2026-12-12** — added phrase ideas to the active backlog: `phrase-card` template, `phrase-breakdown`, cards from tokens `phrase-word-cards`, and phrase creation from texts `text-phrase-cards`.
- **2026-12-13** — `card-model` merged into `main` (`42a34a6`), branch deleted; #32 and #33 removed from the backlog. Branch `search` started: search without a palette, navigation to card search.
- **2026-12-13** — search became a separate results page: the sidebar field searches cards and texts; cards can be previewed and edited, and texts opened in the reader.
- **2026-12-13** — `search` merged into `main` (`e90aa5a`), branch deleted; test installer `Kotoba-Setup-1.14.2-search.exe` checked. [ARCHITECTURE.md](ARCHITECTURE.md) added; architectural refactoring in steps started.
- **2026-12-13** — template capabilities registry in `card-templates.ts`; `CardForm` split into sections (check notice, base-form suggestion, kanji fields, right panel).
- **2026-12-13** — data schema version raised to 3; migrations extracted to `migrations.ts` with a version chain and old-data tests.
- **2026-12-13** — moving and deleting cards protected in `card-ops.ts` and `trash.ts`; the form refuses to save system-deck cards.
- **2026-12-13** — text search extracted to `text-search.ts`, opening the reader — to shared `useOpenText`.
- **2026-12-13** — architectural refactoring completed and merged into `main` (`47e70c9`): architecture note, template registry, version 3 migrations, mutation protection, shared text search. 711 tests, data intact.
- **2026-12-14** — branch `feature/kanji-reading-types`: KANJIDIC2 reading type index, automatic on/kun/name in the form, badges in preview and study.
- **2026-12-14** — kanji reading validation: soft warning after blur, saving is not blocked.
- **2026-12-14** — `feature/kanji-reading-types` merged into `main`; version 1.15.0 released.
- **2026-12-14** — active backlog reordered: value and novelty first, then cosmetics; dependent tickets sit after prerequisites.
- **2026-12-14** — `answer-input` implemented, tested by the user, and merged into `main`; `answer-input` item removed from active backlog.
- **2026-12-14** — `furigana` moved to active backlog after #25 (dictionary readings), with dependencies on #17 and #25 for text; `kanji-components` remains in deep backlog.
- **2026-12-14** — `word-pos-lemma` implemented, tested by the user, and merged into `main`; `word-pos-lemma` item removed from active backlog.
- **2026-12-15** — `text-tokenization` implemented, tested by the user, and merged into `main`; `text-tokenization` item removed from active backlog.
- **2026-12-15** — `text-card-creation` implemented, tested by the user, and merged into `main`; item #18 removed from active backlog.
- **2026-12-15** — `text-marks-dictionary` implemented, tested by the user, and merged into `main`; item #22 removed from active backlog.
- **2026-12-15** — `reading-suggestions` implemented, tested by the user, and merged into `main`; item #25 removed from active backlog.
- **2026-12-16** — `furigana` implemented, tested by the user, and merged into `main`; item #38 removed from active backlog. Along with it, kana and transcription wrapping in reading hints was fixed.
- **2026-12-16** — `lemma-duplicates`, `gloss-lemma`, and `morphology-search` implemented, tested by the user, and merged into `main`; items #27, #24, and #20 removed from active backlog.
- **2026-12-16** — `lemma-search-cards` implemented, tested by the user, and merged into `main`; item #28 removed from active backlog. Item `text-vocabulary-gaps` removed as unnecessary.
- **2026-12-16** — “Phrase” template (`phrase-card`) implemented, tested by the user, and merged into `main`; item #34 removed from active backlog.
- **2026-12-17** — `phrase-breakdown` implemented, tested by the user, and merged into `main`; item #35 removed from active backlog.
- **2026-12-17** — in new kanji cards, on/kun/name readings are filled from KANJIDIC2 automatically.
- **2026-12-17** — version 1.16.0 released.
- **2026-12-17** — after `text-phrase-cards`, CSV/TSV import and JSON deck import features were added to active backlog: template fields, kanji readings, duplicates, safe update, encodings, undo, mapping, preview, and export.
- **2026-12-17** — `phrase-word-cards` implemented, tested by the user, and merged into `main`; item #36 removed from active backlog.
- **2026-12-17** — `text-phrase-cards` implemented, tested by the user, and merged into `main`; item #37 removed from active backlog. Note and card origin are not stored.
- **2026-12-17** — added #54 `free-browse`, #55 `last-deck`, #56 `furigana-known-only` to active backlog; rejected “continue reading”, known-character filter in the card list, and a separate Zen mode.
- **2026-12-20** — import tab “Kana” renamed to “Words”; `csv-import-screen` removed from the backlog: a separate import screen is not needed, the template is already selected in the form.
- **2026-12-20** — `csv-import-undo`, `csv-import-auto-mapping`, and `csv-import-reading-autofill` implemented, tested by the user, and merged into `main`; items #44, #45, and #47 removed from active backlog.
- **2026-12-21** — `csv-import-validation` and `csv-import-preview` implemented, tested by the user, and merged into `main`; items #48 and #49 removed from active backlog.
- **2026-12-21** — creating a kanji card from a word no longer fills the word's deck: deck selection is empty and required, and only kanji decks are listed; the deck name row reserves space so the form does not jump.
- **2026-12-20** — after external review, #57–#59 were added to active backlog immediately after import: save/recovery tests, splitting large files and dangerous mutations, documentation sync. New features are postponed until these checks.
- **2026-12-20** — #60 `perf-accessibility-audit` and #61 `real-user-pilot` removed from the backlog: there is no weak computer for measurements and no pilot users.
- **2026-12-23** — `csv-import-clipboard-multi` and `deck-transfer-import` implemented, tested by the user, and merged into `main`; items #52 and #53 removed from the backlog.
- **2026-12-23** — added “Kanji without cards” overview: banner on the “Kanji” tab, computed list, words modal, and kanji card creation.
- **2026-12-23** — version 1.16.1 released.
- **2026-12-23** — phrase breakdown words are no longer linked to the phrase card or the currently open card; fix tested and merged into `main`.
- **2026-12-23** — `electron-storage-tests` implemented, tested, and merged into `main`; item #57 removed from active backlog. Manual Electron smoke checklist added to `docs/TESTING.md`.
- **2026-12-23** — `maintainability-cleanup` implemented, tested, and merged into `main`; item #58 removed from active backlog. Large screens split, ratings and progress reset extracted to `progress-ops`.
- **2026-12-23** — `docs-sync` completed, tested, and merged into `main`; item #59 removed from active backlog. README, testing docs, and architecture synced with code; version and README checks added to the release checklist.
- **2026-12-23** — `csv-card-export` and `last-deck` implemented, tested by the user, and merged into `main`; items #2 and #55 removed from active backlog.
- **2026-12-23** — full unfinished-session restore implemented, tested by the user, and merged into `main`; the “Continue” button resumes the saved session from the same card and replaces `lastDeckId`.
- **2026-12-23** — starting study of words with kanji from card preview and the deck row, a separate edit icon, and app-style tooltips implemented, tested by the user, and merged into `main`.
- **2026-12-23** — daily goal ring polish on Home tested and merged into `main`; version 1.16.2 released.
