# Kotoba Localization Guide

This document is the single reference for localization in Kotoba. It is written for an engineer or an
AI model asked to maintain an existing locale, translate a new UI string, or add a completely new
language to the application.

Read this whole file before changing locale files. The application has several independent
localization layers, and adding a language means touching all of them unless noted otherwise.

---

## 1. What is localized

Kotoba has five separate localization surfaces:

| Surface | Source of truth | Runtime behaviour | File(s) |
| --- | --- | --- | --- |
| Interface strings | English UI locale | Lazy-loaded per language, with English UI fallback | `src/locales/ui/en.ts`, `src/locales/ui/<code>.ts` |
| Built-in learning content | English content locale | Loaded with the locale; used for built-in kana/kanji cards | `src/locales/content/en.ts`, `src/locales/content/<code>.ts` |
| Help guides | English strings in `HELP_GUIDES` | Translated through per-language maps; English fallback | `src/data/help-guides.ts`, `src/data/help-guides.<code>.ts` |
| CSV header aliases | Alias lists in `csv-mapping.ts` | Used to auto-map imported CSV/TSV columns | `src/lib/csv-mapping.ts` |
| Desktop installer / first-run language | Installer language marker | Applied only on a clean first install | `electron/main.cjs`, `build/installer.nsh`, `package.json` |

The landing pages (`docs/index.html`, `docs/ru/index.html`) are separate static pages. They are not
connected to `LOCALES` and are not generated from the application locales. Do not add an app locale
to the landing page unless the task explicitly asks for a landing-page translation.

The project README files are also separate documents and are not part of the app locale registry.

---

## 2. Runtime architecture

### 2.1 Locale metadata

`src/lib/i18n.ts` owns the locale registry:

```ts
export const LOCALES: LocaleInfo[] = [
  { code: 'en', name: 'English', intl: 'en-US' },
  { code: 'ru', name: 'Русский', intl: 'ru-RU' },
  { code: 'es', name: 'Español', intl: 'es-ES' },
]

export const DEFAULT_LOCALE = 'en'
```

Rules:

- `code` is a short lowercase language code — currently ISO 639-1 two-letter codes. It must match the
  base part of a browser/Windows language tag (`navigator.language.split('-')[0]`), because
  `detectSystemLocale()` compares the first tag segment with `locale.code`.
- `name` is the native language name shown in the Settings language selector. Do not translate this
  name into English (use `Deutsch`, `Français`, `Русский`, etc.).
- `intl` is the BCP 47 tag passed to `Intl.PluralRules`, `Intl.DateTimeFormat`, and
  `Intl.NumberFormat`. It controls plural categories and date/number formatting.
- `DEFAULT_LOCALE` remains `en`. English UI is imported statically as the runtime fallback and must
  continue to be the complete source of truth.
- Do not rename existing locale codes. Saved user settings store the code string.

### 2.2 Chunk loading and fallbacks

`src/lib/i18n.ts` keeps two loader maps:

```ts
const uiLoaders: Record<string, () => Promise<MessageModule>> = {
  ru: () => import('../locales/ui/ru'),
  es: () => import('../locales/ui/es'),
}

const contentLoaders: Record<string, () => Promise<MessageModule>> = {
  en: () => import('../locales/content/en'),
  ru: () => import('../locales/content/ru'),
  es: () => import('../locales/content/es'),
}
```

- English UI is imported directly (`import { messages as enUi } from '../locales/ui/en'`) and is not
  listed in `uiLoaders`.
- Every non-English locale needs an entry in **both** `uiLoaders` and `contentLoaders`.
- `en` needs an entry in `contentLoaders` as well, because the built-in content is displayed from
  the content chunk.
- `loadLocale(code)` loads UI and content chunks in parallel and merges them into one flat message
  map: `{ ...content.messages, ...ui.messages }`. UI keys win if a key ever collides.
- `I18nProvider` (`src/lib/i18n-react.tsx`) reads `data.settings.language`, validates it with
  `isLocaleCode`, loads the locale, and updates `document.documentElement.lang = locale.code`.
- If loading fails, `I18nProvider` falls back to `DEFAULT_LOCALE`.
- `getLocaleInfo()` returns English metadata for unknown or missing codes.
- `getLocale()` returns loaded messages, or English UI messages for English, or an empty message map
  for a non-English locale that has not been loaded yet. Components inside `I18nProvider` wait for
  the loaded locale; the recovery screen loads its own locale explicitly.

### 2.3 Translation and plural lookup

`translateIn(locale, key, params)` is the core lookup:

1. If `params.n` is a number, `Intl.PluralRules(locale.intl).select(n)` chooses a plural category.
2. Plural candidates are tried in order:
   `${key}.${category}`, `${key}.other`, `${key}.one`, then the plain `key`.
3. Lookup checks `locale.messages[key]`; for non-English locales it falls back to English UI
   messages (`enUi`). If nothing exists, the key itself is returned.
4. Placeholders matching `\{(\w+)\}` are replaced with `String(params[token])`. Unknown placeholders
   are left unchanged.

Important consequence: **UI strings fall back to English, but content strings do not.** Content keys
live only in the content chunk. If a content key is missing from a non-English content file, the raw
key (for example `kanji.n5.001.meaning`) is shown. Always translate every content key.

`translate(key, params)` uses the active non-React locale and is used by helpers such as
`src/lib/utils.ts`, `src/lib/srs.ts`, and `src/lib/romaji.ts`.

### 2.4 Language selection and persistence

- `data.settings.language` is a string (`src/types.ts`). `normalizeData()` validates it with
  `isLocaleCode` and falls back to the default/base language if invalid.
- New profiles start with `language: detectSystemLocale()` (`src/data/seed.ts`).
- `Settings.tsx` renders the dropdown directly from `LOCALES`, so adding a registry entry makes the
  language appear in **Settings → App → Language** automatically. It shows `locale.name`.
- On a clean install, the Windows installer can write `installer-language.txt`; the store applies it
  only when no settings file exists yet. The file value must pass `isLocaleCode`.
- `RecoveryScreen.tsx` needs special attention: its `recoveryLanguage()` currently hardcodes `ru`
  and `es` checks when settings are unreadable. Add the new locale there or refactor it to use
  `detectSystemLocale()`/`LOCALES`.

### 2.5 Dates, numbers, and formatting

Date and number formatting uses `locale.intl` through `Intl.*`; do not hardcode month names, weekday
names, or date order:

- `src/lib/utils.ts` (`formatDate`)
- `src/lib/stats.ts` (`buildHeatmap`, `upcomingLoad`, formatters)
- `src/lib/stats.ts` uses `getActiveLocale().intl` in some helpers
- `src/components/StatsBlocks.tsx`, `BackupPanel.tsx`, `TrashPanel.tsx`, `TextReader.tsx`,
  `ProblemCards.tsx`, `Texts.tsx`, `SearchResults.tsx`, `Settings.tsx`, `CardBrowser.tsx`

Just make sure the new `intl` tag is valid and represents the intended regional formatting.

---

## 3. File and key reference

### 3.1 UI strings — `src/locales/ui/en.ts`

English UI is the source of truth. Current English file has about 1,650 flat string keys. It is a
single `export const messages: Record<string, string> = { ... }` object.

Key conventions:

- Keys are flat dot-separated strings, grouped by feature (`nav.*`, `home.*`, `session.*`,
  `settings.*`, `data.*`, `stats.*`, `texts.*`, `cardForm.*`, `kanjiForm.*`, `browser.*`,
  `customStudy.*`, `deckDetail.*`, `deckSettings.*`, `problemCards.*`, `trash.*`, `help.*`,
  `tour.*`, etc.).
- Key names are code identifiers. Never translate or rename a key without changing all code that
  uses it. Keys with dynamic suffixes must keep the suffix values exactly (`overdue`, `new`,
  `knownCharacters`, `kanji`, `tag`, `marathon`, `mistakes`, `problems`, `kana`, `word`, `verb`,
  `adjective`, `phrase`, `hiragana`, `katakana`, `kanji-n5`, `kanji-n4`, `global`, `reading`,
  `writing`, `saving`, `saved`, `error`, etc.).
- Dynamic key families used in code include:
  - `ttsHelp.step{N}Title`, `ttsHelp.step{N}`
  - `decks.tab.${tab}`, `decks.createHint.${tab}`
  - `pos.${kind}`
  - `save.${status}` (`save.saving`, `save.saved`, `save.error`), plus `save.errorText`
  - `recovery.part.${part}`, `recovery.kind.${kind}`
  - `customStudy.${preset}`
  - `deck.${deckId}.name` and `deck.${deckId}.description` for built-in decks:
    `deck.hiragana.*`, `deck.katakana.*`, `deck.kanji-n5.*`, `deck.kanji-n4.*`
  - `session.ratings.<rating>` labels are referenced through label keys in
    `src/components/session/session-ratings.ts`
- Many keys are pluralized. The English file contains each plural family with all four suffix keys
  (`.one`, `.few`, `.many`, `.other`) even though English only uses `one`/`other`; other locales can
  use the CLDR categories their language needs, but must keep at least `.other` or `.one` so the
  test passes.
- Preserve placeholders exactly: `{n}`, `{name}`, `{date}`, `{query}`, `{kanji}`, `{word}`, `{tag}`,
  `{deck}`, `{sign}`, `{shown}`, `{total}`, `{current}`, `{version}`, `{path}`, `{count}`, etc.
  Do not change placeholder spelling, add spaces inside braces, or translate the token name. The
  numeric parameter called `n` must stay `n` because it triggers plural selection.
- Keep product and Japanese-learning terms that are expected to remain in the original form in that
  language's UI (for example `Kotoba`, `日本語`, kana symbols, `JLPT N5`/`N4` where appropriate).
- UI strings are plain text inside a TypeScript object. Do not add JSX/HTML tags, markdown links, or
  template literal interpolation. Use only the existing `{placeholder}` syntax and normal quotes
  escaped for the TS string.
- Keep strings concise and natural. Buttons, badges, and aria labels must remain short enough for the
  existing layout. Check long compound words on mobile widths during smoke testing.
- Preserve punctuation style used in the target language; check whether English text has a leading or
  trailing space inside a string (for example `"{name} — "` style) before removing it.

### 3.2 Built-in content — `src/locales/content/en.ts`

Content strings are keyed by stable identifiers and looked up at display time through `translate`:

- `kana.word.<kana>` — exactly 90 keys: example-word meanings for basic kana signs. Example:
  `"kana.word.あ": "rain"`.
- `kana.note.<kana>` — exactly 8 keys: explanatory notes for special kana signs (`を`, `ぢ`, `づ`,
  `ぱ`, `ヲ`, `ヂ`, `ヅ`, `パ`).
- `kanji.n5.<001..103>.meaning` — 103 keys, meanings for built-in N5 kanji.
- `kanji.n4.<001..181>.meaning` — 181 keys, meanings for built-in N4 kanji.

Total: 382 keys in the current content file. Copy all keys from English verbatim; never renumber or
edit IDs. Translate values only. Built-in card meanings are shown through
`cardMeaning()`/`cardNote()` in `src/lib/content.ts`; user-entered meanings always override localized
content. Built-in deck names/descriptions are **not** in the content file — they are UI keys under
`deck.*` and must be translated in the UI locale file too.

Content style:

- Keep meanings concise, as dictionary glosses. Use the same sense-separator style as the target
  language/English (English uses `;` between senses, for example `"day; sun"`).
- Do not include romanization or extra explanatory sentences unless the English source has them
  (notes do contain full sentences).
- Preserve punctuation and typographic conventions; do not translate keys.

### 3.3 Help guides — `src/data/help-guides.ts`

Help guides are not stored in the UI/content locale files. `HELP_GUIDES` has 15 guides (~265 unique
English text fragments including titles, descriptions, time estimates, intros, step titles/texts/tips,
note titles/texts, and target labels). Each guide stores a `HelpText` object in the form:

```ts
const L = (ru: string, en: string): HelpText => ({ ru, en })
```

English is the fallback within each `HelpText`; Russian is stored next to it. Spanish uses a separate
translation map:

- `src/data/help-guides.es.ts` exports `HELP_ES: Record<string, string>`.
- Its keys are the **exact English strings** from `HELP_GUIDES`, and its values are Spanish.
- `helpText(value, language)` in `src/data/help-guides.ts` returns `HELP_ES[value.en]` for `es`, and
  otherwise `value[language] ?? value.en`.
- The reverse lookup is keyed by English text, so adding or changing an English string requires
  updating every external help map. Do not edit English keys by hand without translating again.
- `src/data/help-guides.test.ts` collects every `HelpText` field from every guide and verifies that
  all of them exist in `HELP_ES`. Extend this test for any new language map you add.

To add a new language for help guides, follow the Spanish pattern:

1. Create `src/data/help-guides.<code>.ts` with
   `export const HELP_<CODE>: Record<string, string> = { ... }` keyed by the exact English strings.
2. Copy the key set from `HELP_GUIDES` / `HELP_ES`; translate every value, including `time`, tips,
   notes and target labels.
3. Import the map in `src/data/help-guides.ts` and extend `helpText()` to return it for the new
   `language` code. Keep English fallback for every other language.
4. Update `help-guides.test.ts` so every extra language map is checked against all collected English
   texts.

### 3.4 CSV header aliases — `src/lib/csv-mapping.ts`

CSV import auto-maps columns from many header aliases in English, Russian, Spanish, and Japanese
(`FIELD_ALIASES`). This is separate from UI strings and does not use locale files. If the new
language should recognize localized spreadsheet headers, add lowercased aliases to the relevant
`FIELD_ALIASES` arrays (both accented and unaccented variants where useful) and add a test case in
`src/lib/csv-mapping.test.ts`. Headers are normalized for case, BOM, spaces, dashes/underscores,
full-width characters and parentheses. Existing aliases must not be removed.

### 3.5 Tests that enforce localization

Run these files mentally before touching code, then actually run them:

- `src/locales/locales.test.ts`
  - Imports `en`, `ru`, `es` UI messages.
  - Computes all English plain keys and plural base keys (keys matching `\.(one|few|many|other)$`).
  - `missingKeys(target)` fails when a plain English key is missing, or a plural base has neither
    `.one` nor `.other`.
  - Checks every message value in every listed locale is non-empty.
  - It currently checks **UI** messages only, not content messages. For a new language, add the new
    UI module to this test; also add an equivalent check for content if you want automated coverage
    of all 382 content keys (recommended).
- `src/data/help-guides.test.ts`
  - Checks unique guide IDs, non-empty Russian/English title, and that every collected English
    `HelpText` exists in `HELP_ES`. Extend this for new help maps.
- `src/lib/i18n.test.ts`
  - Tests `isLocaleCode`, `getLocaleInfo`, `translateIn` parameters/plurals/English fallback, and
    `loadLocale('ru')`/`loadLocale('es')`.
  - Note: it deliberately expects `isLocaleCode('de')` to be `false` and `getLocaleInfo('de')` to
    fall back to `en`. If the new locale code is `de`, update these assertions to use a different
    unsupported code. Add a `loadLocale('<code>')` assertion or update `loadLocale` test coverage.
- `src/lib/tour.test.ts` checks English tour keys exist; no change unless tour keys change.
- Component tests use English/keys via mocked `useI18n` or explicit locale fixtures. They should not
  depend on the host system language. Keep new tests deterministic by passing an explicit locale
  (`en-US`, `ru-RU`, new `intl` tag) rather than relying on `navigator.language` or the operating
  system locale.
- `npm run check` runs typecheck and all Vitest tests; `npm run build` must also pass for UI/CSS/locale
  changes. Do not merge a locale change while either fails.

---

## 4. Step-by-step: add a new locale `<code>`

Use this checklist for a model asked to translate Kotoba into a new language. Replace `<code>` with a
lowercase two-letter code and `<INTL>` with a BCP 47 regional tag (for example `de` / `de-DE`,
`fr` / `fr-FR`, `pt` / `pt-BR`).

### Step 0 — Decide the locale identity and translation quality bar

- Pick an ISO 639-1 code that matches what browsers/Windows report for that language. Check whether a
  language variant needs a regional `intl` tag for date/number formatting.
- Use a native display name in `LOCALES[].name`.
- The translation must be real, human-quality translation, not a rough machine dump. If you are an
  AI model, translate carefully in batches and review terminology/grammar for the whole file. The
  product requires real UI and reference material translation; machine translation without editing
  is not acceptable for a shipped locale.
- Be consistent with terminology across UI, content, and help guides: one term for “deck”, one for
  “card”, one for “review”, one for “kana input”, etc. Keep a short personal glossary while working.
- Do not introduce product features or change English source strings merely to make translation
  easier. If an English source string is wrong or ambiguous, fix English first, then translate.

### Step 1 — Create the UI locale file

Create `src/locales/ui/<code>.ts` by copying the shape of `src/locales/ui/en.ts`:

```ts
export const messages: Record<string, string> = {
  "brand.name": "Kotoba",
  // ... all keys in the same order as English
}
```

Requirements:

1. Translate **all** plain keys and all plural suffix keys from `src/locales/ui/en.ts`. Do not stop
   at a subset; the test will report missing keys.
2. Keep every key spelling and every `{placeholder}` exactly as in English.
3. For plural families, include the categories required by `Intl.PluralRules('<INTL>').resolvedOptions().pluralCategories`
   (or at minimum `.one`/`.other` plus `.few`/`.many` for languages such as Russian, Polish, Czech,
   Ukrainian, etc.). Include `.other` whenever the language has an `other` category. The lookup
   tries the category, then `.other`, then `.one`; missing categories silently fall back to `.other`
   or `.one`. Generate the categories with:

   ```js
   new Intl.PluralRules('de-DE').resolvedOptions().pluralCategories
   ```

   The current English plural families are:
   `count.days`, `count.cards`, `count.kanji`, `home.sub.newLeft`, `home.streak`,
   `home.reviewsToday`, `deckDetail.cardsInDeck`, `deckDetail.kanjiInDeck`, `stats.streak`,
   `stats.reviewsToday`, `stats.heatmapTotal`, `stats.heatmapActive`, `stats.heatmapReviews`,
   `stats.heatmapWork`, `stats.dailyGoalReviewsLeft`, `stats.dailyGoalMinutesLeft`,
   `stats.recordsReviews`, `stats.recordsStreak`, `stats.forecastRemaining`, `stats.forecastPace`,
   `stats.forecastDaysUnit`, `stats.upcomingCards`, `settings.importDecks`, `settings.importCards`,
   `autoBackup.count`, `due.inDays`, `interval.days`, `interval.months`, `interval.years`,
   `problemCards.lapses`, `trash.items`, `settings.trashDays`. Translate every existing letter suffix
   family from English; do not add/remove suffixes in ways that break code references.
   Note: `pos.other` is a normal part-of-speech key (`pos.*`), not a plural form, but the test's
   generic suffix regex also treats it as the plural base `pos`; keep `pos.other` present so that
   check passes.
4. Pay attention to dynamic keys listed in section 3.1 — they are still normal keys in the object,
   but the code constructs the key at runtime, so a typo is not caught by TypeScript.
5. Keep all non-translatable literals: `Kotoba`, `日本語`, kana/kanji glyphs, keyboard key names
   (`Ctrl`, `Esc`, `Space`), URLs/email-like strings, product abbreviations (`JLPT N5`, `N4`),
   `JSON`, `CSV`, `MIT`, `CC BY-SA 4.0`, `ja-JP`, etc., unless the English string clearly expects a
   localized equivalent (for example natural wording around `Ctrl+Z` should keep the key names).
6. Do not leave empty strings. Do not paste English placeholders as a substitute for translation
   except for terms explicitly intended to stay untranslated.

### Step 2 — Create the content locale file

Create `src/locales/content/<code>.ts` by copying `src/locales/content/en.ts` and translating every
value:

```ts
export const messages: Record<string, string> = {
  "kana.word.あ": "...",
  "kana.note.を": "...",
  "kanji.n5.001.meaning": "...",
  // ...
  "kanji.n4.181.meaning": "...",
}
```

- Keep all 382 keys: 90 `kana.word.*`, 8 `kana.note.*`, 103 `kanji.n5.*.meaning`, 181
  `kanji.n4.*.meaning`.
- Translate meanings and notes naturally for learners; keep dictionary gloss style concise.
- Do not translate keys or change numeric IDs. Do not move content translations into the UI file.
- Add a parity check in `src/locales/locales.test.ts` (recommended) or otherwise verify that
  `Object.keys(enContent)` and `Object.keys(newContent)` are equal and no value is empty. Remember:
  missing content keys do not fall back to English at runtime.

### Step 3 — Translate help guides

Follow section 3.3:

1. Create `src/data/help-guides.<code>.ts` with `HELP_<CODE>: Record<string, string>` keyed by exact
   English strings from `HELP_GUIDES`. Use `src/data/help-guides.es.ts` as the key-set example and
   translate all values (guide titles, descriptions, `time`, intros, every step title/text/tip, note
   titles/texts, target labels).
2. Import it in `src/data/help-guides.ts` and extend `helpText()`:

   ```ts
   import { HELP_CODE } from './help-guides.<code>'

   export function helpText(value: HelpText, language: string): string {
     if (language === '<code>') return HELP_CODE[value.en] ?? value.en
     if (language === 'es') return HELP_ES[value.en] ?? value.en
     return value[language as keyof HelpText] ?? value.en
   }
   ```

   Prefer a lookup map for new languages instead of extending the two-language `HelpText` object,
   because the Russian/English pair is already stored in `HELP_GUIDES` and the English-key map keeps
   the source corpus unchanged.
3. Extend `src/data/help-guides.test.ts` to check the new map against `collectTexts()`; all English
   keys must be present.

### Step 4 — Wire the locale into the runtime

Edit `src/lib/i18n.ts`:

1. Add the new `LocaleInfo` to `LOCALES` in the desired selector order:

   ```ts
   export const LOCALES: LocaleInfo[] = [
     { code: 'en', name: 'English', intl: 'en-US' },
     { code: 'ru', name: 'Русский', intl: 'ru-RU' },
     { code: 'es', name: 'Español', intl: 'es-ES' },
     { code: '<code>', name: '<Native name>', intl: '<INTL>' },
   ]
   ```

2. Add the lazy UI loader:

   ```ts
   const uiLoaders: Record<string, () => Promise<MessageModule>> = {
     ru: () => import('../locales/ui/ru'),
     es: () => import('../locales/ui/es'),
     '<code>': () => import('../locales/ui/<code>'),
   }
   ```

3. Add the content loader:

   ```ts
   const contentLoaders: Record<string, () => Promise<MessageModule>> = {
     en: () => import('../locales/content/en'),
     ru: () => import('../locales/content/ru'),
     es: () => import('../locales/content/es'),
     '<code>': () => import('../locales/content/<code>'),
   }
   ```

4. Do **not** add `en` to `uiLoaders`; English UI must remain the static fallback import at the top
   of `i18n.ts`.
5. Verify the following now work automatically through existing code:
   - `isLocaleCode('<code>')` returns `true`.
   - `detectSystemLocale()` matches system language tags whose base is `<code>`.
   - `getLocaleInfo('<code>')` returns its metadata.
   - `loadLocale('<code>')` loads UI and content chunks and merges them.
   - `Settings` language selector displays the new native name and saves the code.
   - `normalizeData()` accepts the saved code.
   - `document.documentElement.lang` updates to `<code>`.
6. Update `src/components/RecoveryScreen.tsx` `recoveryLanguage()`:
   currently only `ru` and `es` are checked against `navigator.language`. Add `<code>` detection or
   refactor to use the locale registry/system detector. The recovery screen must be able to show the
   new language when settings are damaged but the system language matches.

### Step 5 — Installer, first-run language, and desktop shell (if the language should be offered there)

The app will already detect the system language on a fresh profile once `LOCALES` is updated. To make
the Windows installer offer the new language as a radio option:

1. `electron/main.cjs`: add `<code>` to `SUPPORTED_LANGUAGES` (`new Set(['en', 'ru', 'es', '<code>'])`).
   This controls whether `app:installer-language` accepts `installer-language.txt`.
2. `package.json`: add the NSIS locale identifier to `build.nsis.installerLanguages` (for example
   `de_DE`, `fr_FR`). The existing list is `en_US`, `ru_RU`, `es_ES`.
3. `build/installer.nsh`:
   - add NSIS `LangString` entries for the new language ID for `KOTOBA_LANG_TITLE` and
     `KOTOBA_LANG_SUBTITLE`;
   - add `$kotobaLang<Language>` variable and radio button, with native label and position;
   - map `$LANGUAGE` in `preInit` to the new code if the installer itself runs in that language;
   - handle the new radio button in `KotobaLanguagePageLeave`;
   - keep the existing English/Russian/Spanish IDs and fallback behaviour intact.
4. The installer marker is written only on a clean install when no settings file exists. Existing
   users keep their in-app language. Test the installer page with `/choose-language` if you can.
   If the task only asks for app UI translation, it is acceptable to implement app support without
   adding an installer radio option, but then document that the installer still offers only the old
   languages; do not leave `SUPPORTED_LANGUAGES` inconsistent if you add the code to the installer.

### Step 6 — Localized CSV header aliases (recommended)

If users of the new language will import spreadsheets with localized column names, edit
`src/lib/csv-mapping.ts`:

- Add lowercased header synonyms to the corresponding `FIELD_ALIASES` arrays:
  `front`, `reading`, `readings`, `readingKana`, `readingTranscription`, `meaning`, `note`, `tags`,
  `mnemonic`, `kanjiForm`, `literal`, `situation`, `expectedResponse`, `politeness`, `verbClass`,
  `verbForms`, `adjectiveClass`, `adjectiveForms`, `observedForms`.
- Add accented/unaccented variants where applicable. Keep all existing English/Russian/Spanish/
  Japanese aliases.
- Add/update tests in `src/lib/csv-mapping.test.ts` with a localized header sample.

### Step 7 — Update tests and verification

1. Update `src/locales/locales.test.ts`:
   - import `messages as <code> from './ui/<code>'`;
   - add `['<code>', <code>]` to the non-empty check and add a `missingKeys(<code>)` test -> expected
     `[]`;
   - add `import { messages as enContent } from './content/en'` and new content module if you add
     content parity coverage;
   - if you add content parity coverage, also include `en`/existing locales so future changes do not
     regress.
2. Update `src/data/help-guides.test.ts` to verify all help map entries exist for the new code.
3. Update `src/lib/i18n.test.ts`:
   - if `<code>` equals the currently unsupported-test code (`de`), replace the unsupported example
     in `isLocaleCode` and `getLocaleInfo` tests;
   - add `loadLocale('<code>')` and check a couple of keys from UI and content exist.
4. Run:

   ```bash
   npm run check
   npm run build
   ```

   `npm run check` must pass all tests and TypeScript. `npm run build` catches lazy chunk/import
   errors and bundle problems.
5. Manually smoke-test in the browser/Electron:
   - switch Settings → App → Language to the new locale, reload, confirm it persists and
     `document.documentElement.lang` is `<code>`;
   - check navigation, buttons, aria labels, tooltips, modals, session flow, settings, stats,
     dates/numbers, help guides, built-in kana/kanji cards (localized meanings/notes), and recovery
     screen if reachable;
   - verify plural strings with counts 0, 1, 2, 5, 21, 100 in the new language;
   - check long translations at mobile widths and desktop for clipped buttons/labels;
   - check CSV import header auto-mapping if aliases were added;
   - for installer changes, verify a clean install and the installer language page.

---

## 5. Maintaining existing locales

### Adding a new UI key

1. Add the English key and value to `src/locales/ui/en.ts` first. Prefer a descriptive namespace
   and reuse existing terms.
2. Add the translation to every other UI locale (`ru.ts`, `es.ts`, new locales) in the appropriate
   neighbourhood. Run `npm run check`; missing keys fail `locales.test.ts`.
3. If the key is pluralized (`{n}`), add all required suffix keys for each locale. Do not leave a
   plural family with only the wrong category; for example Russian needs `one/few/many/other`, English
   uses `one/other` but the repository convention includes all four suffixes in English.
4. If the key uses a parameter, use the same parameter names as English and update any callers if a
   new parameter is introduced. Check dynamic key callers with search (`t(\`` / `translate(\``) before
   renaming.
5. Remove stale keys from every UI locale together when a feature is deleted. Code review checks for
   unused locale keys, but dynamic prefixes (`pos.`, `recovery.part.`, `decks.tab.`, etc.) and plural
   suffixes must be checked before deletion.

### Changing an English source string

- If it is a UI key, update the English value and update every locale value; tests only catch missing
  keys/empty values, not semantic drift.
- If it is a help-guide English string, it is also a key in every external help map (`HELP_ES`, new
  maps). Rename the key in all maps or add a new entry and remove the old one; otherwise the test
  fails or the guide shows English fallback.
- If it is a built-in content value, update all content locale files; keys remain stable.
- If it is a CSV alias, keep old aliases and add/change carefully; tests in `csv-mapping.test.ts`
  protect compatibility.

### Adding a new content key

- Content keys are tied to built-in card IDs/data (kana and kanji packs). Add the English key to
  `src/locales/content/en.ts` and to every content locale file, keeping the same key.
- Content keys have no English fallback at runtime; verify every locale has the key.
- Built-in deck names/descriptions are UI keys (`deck.<id>.name` / `.description`), not content keys.

### Adding a new help guide

- Add the Russian and English texts to `HELP_GUIDES` in `src/data/help-guides.ts` using `L(...)` /
  `step(...)`.
- Add the exact English strings and translations to each external help map (`help-guides.es.ts`, new
  `help-guides.<code>.ts`) and extend help-guide tests. Run the guide search and open the guide in
  every supported language.

### Adding a new CSV alias

- Add lowercase variants to `FIELD_ALIASES` in `src/lib/csv-mapping.ts`; keep existing aliases; add a
  small unit test case in `csv-mapping.test.ts`.

### Runtime language behaviour

- Do not use `i18n.ts` imports in tests that need a fixed locale without setting the active locale;
  pass a `Locale` object to `translateIn` or mock `useI18n` with an explicit `intl` value.
- Do not read `navigator.language` inside components except for the intentional first-run/recovery
  detection paths. Store choice in `data.settings.language`.
- Keep `document.documentElement.lang` synchronized through `I18nProvider`; if adding a new place
  that changes locale outside React, call `setActiveLocale` and update `lang` consistently.

---

## 6. Quick quality checklist for a translation PR

- [ ] UI file imports/exports match, all keys from English are present, no empty values.
- [ ] All placeholders `{...}` are preserved byte-for-byte, including `{n}`.
- [ ] Plural suffixes match CLDR categories for the new `intl` tag and existing plural families.
- [ ] Content file has all 382 keys (or current English count) with no key edits and no empty values.
- [ ] Content translations are concise dictionary glosses; notes/meanings read naturally.
- [ ] Help-guide map has every English guide string, including time, tips, notes, target labels.
- [ ] `LOCALES`, `uiLoaders`, `contentLoaders` updated in `src/lib/i18n.ts`; `en` remains static UI
      fallback and still has content loader.
- [ ] `RecoveryScreen` fallback handles the new code.
- [ ] `locales.test.ts`, `help-guides.test.ts`, `i18n.test.ts` updated for the new code; tests pass.
- [ ] `npm run check` and `npm run build` pass.
- [ ] Smoke-tested language switch, persistence, dates/plurals, help, built-in cards, and responsive
      layout in the new language.
- [ ] Installer/first-run changes only if requested, with `SUPPORTED_LANGUAGES`, `installerLanguages`,
      and `installer.nsh` kept consistent.

---

## 7. Current locale matrix

| Code | Native name | Intl tag | UI loader | Content loader | Help map | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `en` | English | `en-US` | static fallback (`enUi`) | `src/locales/content/en.ts` | built into `HELP_GUIDES` (`HelpText.en`) | complete, default |
| `ru` | Русский | `ru-RU` | `src/locales/ui/ru.ts` | `src/locales/content/ru.ts` | built into `HELP_GUIDES` (`HelpText.ru`) | complete |
| `es` | Español | `es-ES` | `src/locales/ui/es.ts` | `src/locales/content/es.ts` | `src/data/help-guides.es.ts` (`HELP_ES`) | complete |

When adding a locale, add its row here as well.
