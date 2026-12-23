# Kotoba · 言葉

**English** · [Русский](README.ru.md)

<p align="center">
  <img src="build/icon.png" alt="Kotoba app icon" width="120" />
</p>

<p align="center">
  <strong>A calm desktop app for learning Japanese with flashcards.</strong><br />
  Kana, N5/N4 kanji, and your own decks — offline, private, and always at hand.
</p>

<p align="center">
  <a href="https://github.com/gorechi/Kotoba/releases/latest"><img src="https://img.shields.io/github/v/release/gorechi/Kotoba?label=latest%20release" alt="Latest release" /></a>
  <img src="https://img.shields.io/badge/platform-Windows-0078D4" alt="Platform: Windows" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea44f" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/works-offline-6b8e5a" alt="Works offline" />
</p>

> **Kotoba** (言葉) means “words” in Japanese. This is a small, quiet study companion: no account, no feed, no notifications — just cards, gentle repetition, and your own pace.

## Why Kotoba

- **Everything stays with you.** Decks, progress, and history are stored on your computer. Nothing is sent to a server.
- **Works offline.** Fonts and card data are bundled with the app; the only network request is the update check.
- **Gentle by design.** Small batches of new cards, calm animations, and no pressure — you study at your own pace.
- **Yours to shape.** Built-in decks are ready to study, and custom decks and cards take a couple of clicks.
- **Three languages.** The interface is available in English, Russian, and Spanish and can be switched at any time.

## Download

Get the latest installer from [GitHub Releases](https://github.com/gorechi/Kotoba/releases/latest):

- **Kotoba-Setup-1.16.2.exe** - Windows x64 installer (NSIS). You can choose the installation folder; a desktop shortcut is created.
- The installer is not code-signed, so Windows SmartScreen may show a warning on first launch.

Kotoba also runs in the browser for development — see [Development](#development).

## Screens at a glance

| Screen | What it is for |
| --- | --- |
| **Study** | Today’s review, your decks, and custom study sets |
| **Decks** | Built-in and custom decks by template: kana, kanji, words, verbs, adjectives, phrases |
| **Cards** | Search, filter, and organize the whole collection |
| **Library** | Texts, reading, translation, and cards from words and phrases |
| **Problems** | Cards with frequent or recent mistakes |
| **Kana map** | Progress for every hiragana and katakana character |
| **Statistics** | Streak, accuracy, activity, and progress by deck |
| **Data** | CSV/TSV import, deck transfer, backups, and trash |
| **Settings** | Goals, appearance, study pace, speech, and updates |
| **Help** | Friendly step-by-step guides |

## What’s inside

### Study

- **Built-in kana decks** — hiragana and katakana, 71 cards each (46 basic characters + 25 voiced). Basic characters include example words.
- **Kanji N5 and N4** — 103 N5 and 181 N4 kanji with readings, meanings, and up to two example words. Meanings and translations follow the app language. The built-in cards are protected from editing; create your own kanji deck to add or change cards.
- **Reading and Writing modes** - choose a mode next to the Study button. Reading shows Japanese and asks for the reading and meaning; Writing shows the meaning and asks you to write the Japanese yourself. In a Reading session, the keyboard icon in the header turns on typed answer checking: enter the reading in romaji, kana, or Cyrillic, and the app checks it and records a separate input accuracy. The Normal/Hard setting controls whether the transcription is visible in Writing mode.
- **Spaced repetition** — a card returns after 10 minutes, 12 hours, 1 day, 3 days, and so on, based on your rating. New cards are introduced in small portions to avoid overload.
- **Mistake review** — at the end of a session you see the cards you marked “Again”, with reading, translation, and a listen button. “Practice mistakes again” starts a session with just those cards.
- **Undo** — pressed the wrong rating? Use the Undo button or `Ctrl+Z`; progress and statistics are restored.
- **Free browse** — open a deck or a custom set in view mode: all cards in deck order, no ratings, progress, or SRS changes; flip with Space and move with ←/→ or the on-screen buttons.
- **Continue button** - the home screen resumes the last unfinished session from the exact card where you stopped, including the queue, position, statistics, and mistakes. It survives closing the session, an app crash, or a restart, and disappears after the session is completed normally.
- **Words with a kanji** - in a kanji card's preview (in the "Words with this kanji" block) and in its row inside a deck (to the right of the listen button), the book and pencil buttons start a Reading or Writing session with all word, verb, and adjective cards containing that kanji.
- **Custom study** — ready-made sets for overdue cards, new cards, known characters, kanji only, a tag, a 50-card marathon, mistakes from the last week, and problem cards. Build and save your own sets with filters for deck, type, writing system, tag, size, session size, and order.

### Decks and cards

- **Custom decks and cards** — kana, kanji, words, verbs, adjectives, and phrases. Word-like cards store kana and kanji spellings, kanji cards keep typed readings, verbs and adjectives have generated forms that can be corrected by hand, and phrases store translation, literal meaning, politeness, situation, and expected response. Rename, recolor, or delete a deck at any time. Decks are grouped by template.
- **Kana input without a Japanese keyboard** — type romaji and the field turns it into kana. Use the `abc / あ / ア` toggles, the extra characters panel, and “Add and keep going” to enter a batch of cards quickly.
- **Tags** — add arbitrary labels when creating or editing a card. The app suggests tags already used in the deck, and tags can be used as filters.
- **Cards screen** — search, filter by deck, type, status, tag, or mnemonic, sort, drag cards between decks, and use bulk actions: move, suspend, mark as known, reset progress, add a tag, or delete.
- **Kana map** — a grid of hiragana and katakana with per-character progress, status colors, and a mnemonic indicator. Click a character to study just that card.
- **Mnemonics** — save a personal association for any card. It is hidden by default and opens with the lightbulb button; you can also add or edit it during a session.
- **CSV/TSV import and export** — paste from a spreadsheet or queue several files, detect encoding and delimiter, map columns automatically or by hand, autofill readings and forms with dictionary hints, validate rows, browse a paginated preview with duplicate handling, and undo an import or keep a safety copy before applying it. Export one deck or all cards to CSV with UTF-8 BOM for Excel and Google Sheets; the columns round-trip back through import.
- **Deck transfer** — export and import `.kotoba-deck.json`; import previews templates and damaged cards, lets you pick cards, add them to a new or existing deck, and resolve duplicates with skip / update / add.

### Progress and comfort

- **Statistics** — streak, accuracy, 14-day review activity, progress by deck, and a reading/writing practice breakdown.
- **Goals and pace** — a daily goal by reviews or minutes, long-term targets for total reviews, learned cards, and days in a row, plus how many new cards each deck introduces per day.
- **Lightweight progress saves** — reviews are batched on disk and flushed when you pause or leave a session, so studying does not rewrite files on every card.
- **Per-deck settings** — new-card limits, review limits, card order, and the study mode can be adjusted for each deck.
- **Themes** — light, dark, or system.
- **Collapsible sidebar** — collapse the navigation into an icon-only rail to give the cards more room. Hover an icon to see its name; the collapsed state is remembered between launches.
- **Text-to-speech** — the speaker button reads Japanese with the system voice (`ja-JP`). A Japanese voice must be installed in Windows: Settings → Time & Language → Language & region → add Japanese with the speech component. If no Japanese voice is found, the app shows a hint instead of playing the wrong voice.
- **Help center** — step-by-step guides grouped into **System** and **Learning**: speech setup, backup and deck transfer, CSV import, system setup, custom sets, the Cards screen, kana and kanji cards, card templates, verb/adjective forms, study modes and screen, kana map, statistics, library, and problem cards.
- **Update checks** — Kotoba checks GitHub Releases on startup and from Settings. If a newer version exists, Settings shows an **“Update available”** badge with a link to the release page. Nothing is downloaded or installed automatically.
- **Backups** — export and import the full JSON backup, open the data folder, or reset progress from **Data → Backups**.
- **Data recovery** — if a data file is damaged, Kotoba keeps the damaged file aside, tries the `.bak` copy, and otherwise offers to import a backup or start fresh instead of silently overwriting your progress.
- **Automatic backups** — choose a folder and a schedule (never, on close, daily, every two or three days). The last seven automatic copies are kept.
- **Save status** — the title bar shows when changes are saving or saved, and warns you if writing to disk fails, with a retry button.
- **One window at a time** — launching Kotoba again brings the existing window to the front instead of opening a second copy that could compete for the same data files.

## Getting started

1. Download and run the installer from [Releases](https://github.com/gorechi/Kotoba/releases/latest).
2. Open **Study** and start with Hiragana or Katakana, or go to **Decks → Kanji** for N5/N4.
3. Choose **Reading** or **Writing** next to the Study button.
4. Set a comfortable daily goal in **Settings** — 5–10 new cards per day is a good start.
5. If the speaker stays silent, open **Help → How to enable speech** for the Windows voice setup.

## Keeping Kotoba up to date

Kotoba checks for updates when it starts and whenever you press **Settings → Updates → Check for updates**. If a new version is found, the panel shows **“Update available”** and a download button that opens the GitHub release page. The app never downloads or installs anything in the background.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` / `Enter` | flip the card |
| `1` | Again — the card will return after a few cards |
| `2` | Hard |
| `3` | Good |
| `4` | Easy |
| `Ctrl+Z` | undo the last rating |
| `Esc` | leave the session |

## Adding cards

Kana-style fields work in `あ` mode by default — type in Latin letters (kanji fields accept Japanese text directly):

| Typed | Result |
| --- | --- |
| `mizu` | みず |
| `gakkou` | がっこう |
| `konnichiha` | こんにちは |
| `kan` + `Tab` | かん |
| `ko-hi-` in `ア` mode | コーヒー |

- `abc` — plain Latin input with no conversion;
- `あ` and `ア` — hiragana and katakana;
- below the field is a panel of `っ ゃ ゅ ょ ぁ ぃ ぅ ぇ ぉ ゔ ー` (in katakana — `ッ ャ ュ ョ … ヴ`);
- the reading is filled in as romaji automatically until you start editing it manually;
- “Add and keep going” or `Ctrl+Enter` saves the card and keeps the form open for the next one.

## Tags and filters

The card form has a **Tags** field for arbitrary labels (for example, `#noun`, `#verb`, `#N5`). As you type, the app suggests tags already used in the deck.

On a deck page, filters appear above the card list:

- **Tags** — click a tag to show only cards with it. Multiple tags can be selected.
- **Status** — All, New, Due, Learned.
- **Search** — by word, reading, translation, note, or mnemonic.

## Where your data lives

In the packaged app, data is stored in `%APPDATA%\Kotoba\`:

| File | Contents |
| --- | --- |
| `kotoba-content.json` | decks and cards |
| `kotoba-settings.json` | settings |
| `kotoba-progress.json` | SRS progress |
| `kotoba-history.json` | study history |
| `kotoba-session.json` | unfinished session snapshot (optional) |

In browser mode, the app uses IndexedDB with `localStorage` as an emergency fallback.

To move your studies to another computer, use **Data → Backups → Export**, then import the file on the other machine. To open the folder directly, use **Data → Backups → Data folder**.

## CSV/TSV and deck import

Open **Data** and choose **Words** or **Kanji**. You can choose one or several `.csv` / `.tsv` files or paste a table copied from Excel or Google Sheets. The importer detects the encoding and delimiter, treats the first row as headers, maps columns by header names, and fills missing readings and forms from the dictionary and analyzer when autofill is on.

The preview shows validation errors and warnings, duplicates with `skip / update / add` actions, and a paginated card list. Only cards are imported; study progress and history are not affected. Before applying an import in Electron Kotoba keeps a `kotoba-before-import-*.json` safety copy, and the import can be undone from the notification.

**Data → Backups** also exports and imports `.kotoba-deck.json` decks. The import preview shows the deck template, card distribution, and damaged cards; you can choose cards, target a new or an existing deck, and decide what to do with duplicates.

## Development

Node.js 20+ is required (tested on Node 24 LTS).

```powershell
npm install
npm run dev
```

`npm run dev` starts Vite and the Electron window together. For the browser only:

```powershell
npm run dev:web
```

Then open `http://localhost:5173`.

### Building

```powershell
npm run build   # web build in dist/
npm run dist    # Windows installer in release/Kotoba-Setup-1.16.2.exe
```

The installer is an NSIS package: it lets the user choose the installation folder and creates a desktop shortcut. Code signing is not configured.

### Project structure

```
electron/          main process, file storage, backups, update check, preload
src/
  components/      study card, deck and card forms, modals, sidebar, import panels
  data/            kana and kanji seed data, help guides
  lib/             SRS, statistics, study queues, validation,
                   romaji→kana, CSV/TSV parsing, duplicates, updates, version
  pages/           Home, Decks, Cards, Library, Search results, Problems,
                   Unknown kanji, Kana map, Statistics, Data, Settings, Help
  state/           data store and autosave
  styles/          themes and component styles (entry: styles.css)
scripts/           dev launcher, dictionary and icon build scripts
build/             application icons
```

On load, data passes through `src/lib/normalize.ts`: corrupted or incomplete JSON is restored, built-in decks are put back in place, and progress is not lost.

Architecture, data invariants, and the rules for adding features live in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md). Interface decisions are in [`docs/DESIGN.md`](docs/DESIGN.md), testing in [`docs/TESTING.md`](docs/TESTING.md), and priorities in [`docs/BACKLOG.md`](docs/BACKLOG.md).

### Tech stack

Electron · React · TypeScript · Vite · wanakana. No backend and no telemetry.

## Fonts, data sources, and licenses

The project code is distributed under the **MIT** license. The full text is in [`LICENSE`](LICENSE).

The app works offline and does not download fonts from the network. The landing page also self-hosts its font.

- **Caveat** - the handwriting font on the landing page. Author: The Caveat Project Authors. License: SIL Open Font License 1.1. Font file: `docs/assets/fonts/Caveat-Regular.ttf`, license text: [`public/fonts/OFL-Caveat.txt`](public/fonts/OFL-Caveat.txt).

Caveat is distributed under SIL OFL 1.1: it can be freely used, modified, and embedded. The MIT license applies to the app code; it does not apply to the font.

The built-in N4 kanji readings, vocabulary, and example-word glosses are derived from **KANJIDIC2** and **JMdict** (Electronic Dictionary Research and Development Group), distributed under **CC BY-SA 4.0**. The word selection structure was adapted from the open [JLPT Kanji](https://github.com/vakho10/jlpt-kanji) project. Russian translations and the compact card format were prepared for this project. The derived N4 content remains available under CC BY-SA 4.0.

The part-of-speech index in `src/data/dictionary` is derived from JMdict via [jmdict-simplified](https://github.com/scriptin/jmdict-simplified). It is distributed under CC BY-SA 4.0. The source version and checksums are in `src/data/dictionary/manifest.json`; rebuild and license details are in [`src/data/dictionary/README.md`](src/data/dictionary/README.md).

The kanji reading-type index in `src/data/kanji-readings.json` is derived from KANJIDIC2 via [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) and is distributed under CC BY-SA 4.0. The source version, checksum, and attribution are in `src/data/kanji-readings.manifest.json`; the build script is `scripts/build-kanji-readings.mjs`.

## A note on how this was made

Kotoba is a **personal hobby project**, not a commercial product or an official release.

- A significant portion of the code was written with AI tools — the so-called “vibe coding”. I set the tasks, made the decisions, and reviewed the result, but I did not write every line by hand.
- I do not hide the use of AI and state it explicitly so that no one gets the impression of deception. I do not claim authorship of every line of code or any patent rights to the project. The copyright notice in [`LICENSE`](LICENSE) refers to the project as a whole.
- The code is provided **“as is”**, without warranties. It may contain bugs, rough edges, and fragments of unclear origin.
- The original repository is https://github.com/gorechi/Kotoba — the source of truth. Forks and copies must not be presented as the original.
- If you find third-party code, a font, an image, or any other material used without attribution or a license, please let me know — I will check it and either fix or remove it.
- Please do not treat this project as legally vetted or commercially supported.

## Contributing

Ideas, bug reports, and kind feedback are welcome — open an [issue](https://github.com/gorechi/Kotoba/issues). There is no roadmap and no promise of deadlines; this is a small project made for the joy of studying.

## License

[MIT](LICENSE) © 2026 Kotoba
