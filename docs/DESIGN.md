# Kotoba design

This document records accepted decisions about the interface and visual design: principles, patterns, constraints, and reasons. It does not replace the code, but it stores the complete map of the system palette.

- Technical values for colour tokens, fonts, radii, and shadows are defined in `src/styles/base.css` (`:root` and `[data-theme='dark']`). The palette tables below must match `base.css`.
- The source of truth for layout and behaviour is the components and CSS in `src/styles/`.
- This document stores what cannot be reliably derived from the code: why something is done this way and what should not be done.

New decisions are added here. If a decision changes an old rule, update the existing item rather than adding a contradictory one.

---

## 1. Principles

- A calm interface without gamification, reminders, or pressure.
- No settings that break the design. Settings exist only where a scenario changes, not for appearance.
- Do not add features for their own sake.
- Data and progress matter more than spectacle: nothing disappears or breaks for the sake of an animation.
- The interface speaks briefly and to the point. A hint is needed where people would otherwise make a mistake, not as decoration.
- The app is for a real person who wants to learn; the main thing is convenience, flexibility, and clarity, not demonstrating capabilities. Do not build cataloguing systems or artificial connections between cards, texts, phrases, and words. A card is a self-contained unit: we do not store or show where it came from, and we do not link it to the source text, another phrase, or the word it was made from; we do not fill the note with the original context. This applies both to computed connections and to “just showing them side by side”: if a connection does not solve a specific task for the learner right now, it is unnecessary.
- Aesthetics and attention to detail are part of the product, not a separate feature: rhythm, spacing, focus, hover states, careful animations that respect `prefers-reduced-motion`, empty states, and wording. Every task includes this layer, even if the functionality itself is small.
- The interface is assembled from app components. We do not use controls drawn by the operating system that do not follow the theme.
- Hints and choices are not mixed: a non-selectable state does not look like a list item.
- Input validation is a hint, not a prohibition: we warn about a possible mistake but do not prevent saving if the user is sure.

## 2. Visual language

### Logo

- The mark is the kanji **言** on a terracotta rounded square with a gradient from `--accent` to `--accent-ink`.
- The same mark is used in the header, on the loading screen, in the app icon, favicon, and on the landing page.

### System palette and themes

- A warm “paper” base: the light theme has a milky background, the dark theme is almost black with a warm tint.
- All system colours are defined as tokens in `src/styles/base.css` for light (`:root`) and dark (`[data-theme='dark']`) themes. In other CSS files we do not use literal `#hex`, `rgb()`, or `hsl()` — only tokens and their `color-mix` derivatives.
- **“System red” is `--accent`** (the terracotta accent), not `--red`. `--red` is only the semantic colour for errors and dangerous actions.
- There is one accent; we do not introduce new accent colours.
- Statuses (`--green`, `--amber`, `--red`, `--blue`) are semantic. The exception is underlines of adjacent cards in the reader: there `--text` and `--accent` are used as differentiators.

#### Background, surfaces, text, and lines

| Token | Light theme | Dark theme | Purpose |
|---|---|---|---|
| `--bg` | `#f6f2eb` | `#131211` | Main window and screen background |
| `--bg-deep` | `#efe9df` | `#0e0d0c` | Deep background; mixed in for darkening |
| `--surface` | `#ffffff` | `#1c1a18` | Cards, modals, panels |
| `--surface-2` | `#fbf8f3` | `#221f1c` | Fields, nested blocks, hover underlays |
| `--text` | `#1d1b18` | `#f3eee6` | Main text, odd card underlines |
| `--text-soft` | `#4c4841` | `#cfc7ba` | Secondary text, labels, underline hover |
| `--muted` | `#837c6f` | `#948c7e` | Metadata and hints; not for long text |
| `--line` | `rgba(29, 27, 24, 0.09)` | `rgba(255, 255, 255, 0.08)` | Thin borders and separators |
| `--line-strong` | `rgba(29, 27, 24, 0.16)` | `rgba(255, 255, 255, 0.16)` | Stronger borders, hover and focus |

#### Accent

| Token | Light theme | Dark theme | Purpose |
|---|---|---|---|
| `--accent` | `#e1523d` | `#f0634c` | System accent: primary buttons, focus, selection, active states, even card underlines |
| `--accent-ink` | `#c03e2b` | `#f47863` | Contrast accent for gradients, the logo, and accent text |
| `--accent-soft` | `color-mix(in srgb, var(--accent) 12%, transparent)` | `color-mix(in srgb, var(--accent) 16%, transparent)` | Soft accent background |

#### Semantic statuses

| Token | Light theme | Dark theme | Purpose |
|---|---|---|---|
| `--green` | `#4e8a62` | `#6fa980` | Success, correct answer, “Easy” rating |
| `--amber` | `#c08a2e` | `#d6a24b` | Warning, “Hard” rating, hint |
| `--red` | `#d24b3f` | `#e9665a` | Error, dangerous action, wrong answer, “Again” rating |
| `--blue` | `#4a6fc1` | `#7c95da` | Information, “Good” rating, items being learned |

#### Utility colours, scale, and shadows

| Token | Light theme | Dark theme | Purpose |
|---|---|---|---|
| `--on-accent` | `#ffffff` | `#ffffff` | Text and icons on `--accent`, `--red`, and status badges |
| `--scrim` | `rgba(22, 19, 16, 0.45)` | `rgba(22, 19, 16, 0.45)` | Modal backdrop (with `backdrop-filter: blur(6px)`) |
| `--scrim-strong` | `rgba(8, 10, 14, 0.62)` | `rgba(8, 10, 14, 0.62)` | Tour dimming |
| `--heat-0` | `#ece8e1` | `#25221f` | No activity |
| `--heat-1` | `#b7dcc0` | `#24442f` | Minimal activity |
| `--heat-2` | `#86c596` | `#2f6a42` | Low activity |
| `--heat-3` | `#58a46f` | `#46955c` | Medium activity |
| `--heat-4` | `#3f7a52` | `#6fc182` | High activity |
| `--shadow-sm` | `0 1px 2px rgba(29, 27, 24, 0.04), 0 6px 18px rgba(29, 27, 24, 0.05)` | `0 0 0 0 transparent` | Cards, fields, small elevations |
| `--shadow-md` | `0 18px 40px rgba(29, 27, 24, 0.1), 0 2px 8px rgba(29, 27, 24, 0.05)` | `0 0 0 0 transparent` | Modals, popovers, large elevations |

#### Palette previews

- [Light theme](assets/palette/light.svg)
- [Dark theme](assets/palette/dark.svg)

The images are generated from `src/styles/base.css` by `npm run palette:build`; do not edit them manually. Check freshness with `npm run palette:check`.

#### States and usage

- Primary button `.btn-primary`: background `--accent`, text `--on-accent`, hover `color-mix(in srgb, var(--accent) 88%, var(--bg-deep))`, disabled — `opacity: 0.45`.
- Danger button `.btn-danger`: background `--red`, text `--on-accent`. `.btn-danger-ghost`: background `color-mix(--red 11%)`, text `--red`, border `color-mix(--red 24%)`, hover — 18%.
- Ghost button `.btn-ghost`: background `--surface`, text `--text-soft`, border `--line`, shadow `--shadow-sm`; hover — border `--line-strong`, text `--text`.
- Focus: `2px` in `color-mix(in srgb, var(--accent) 70%, transparent)` with a `2px` offset. Text selection: `--accent` at 25%.
- Fields: background `--surface-2`, border `--line`, text `--text`, placeholder `--muted`.
- Modal: background `--surface`, shadow `--shadow-md`, backdrop `--scrim`.
- Card underlines in the reader: dashed `4px`, odd — `--text`, even — `--accent`; hover and focus — `--text-soft`.

### Typography

- Base UI text — 14.5 px, `--font-ui`.
- Headings — `--font-display`, `h1` from 28 to 38 px, `h2` — 16 px.
- Japanese text — `--font-jp` (sans-serif), kana and large characters — `--font-kana` (Mincho).
- Micro-labels: 10–11 px, uppercase, spaced, colour `--muted`. These are section labels, not body text.
- Minimum sizes: form labels are no smaller than 10.5 px, values — 14 px. Do not use text smaller than 10 px in the interface.
- Long Japanese forms wrap (`overflow-wrap: anywhere`) instead of being clipped.

### Shape and materials

- Radii: 10–11 px for fields and buttons, 18 px for cards, 22–28 px for modals and the study card.
- Shadows are soft and low-contrast. In the dark theme, shadow effects are not used: `--shadow-sm` and `--shadow-md` are transparent, and elements do not add their own `box-shadow` (including hover states and popovers).
- Borders are thin and semi-transparent. Dividers inside modals — `1px solid var(--line)`.
- Hover and focus tooltips use the custom `TooltipLayer`, not the system `title`: background `--surface`, border `--line-strong`, text `--text`, radius 8 px, 11.5 px, delay around 0.22 s on hover and immediately on keyboard focus. The system `title` is removed while showing and restored afterwards; in the dark theme the shadow is transparent per the general rule, and with `prefers-reduced-motion` the animation is disabled.

### Motion

- Fast transitions of 0.15 s for hover and focus.
- Modal appearance — 0.22 s, backdrop — 0.18 s.
- Study card flip — 0.55 s.
- With `prefers-reduced-motion: reduce`, animations are disabled and the card flip becomes instant.

## 3. Frame

- Sidebar: 236 px, collapsed — 74 px. At widths up to 980 px — 200 px.
- Main area: padding 38/46/64 px; at widths up to 1180 px — 32/32/56 px.
- Navigation is a vertical list with icons and labels; the active item is highlighted with a background, without bright fills.
- There is one “Decks” section: templates are tabs inside it (Kana, Kanji, Words, Verbs, Adjectives, Phrases). A deck lands on a tab by its default template; creating from a tab preselects that template.
- The main area scrolls independently; the whole page does not scroll (`body { overflow: hidden }`).

### Responsive design

- 1180 px — main screen padding and decor are reduced.
- 980 px — narrower menu; modals with a side column collapse into one column.
- 720 px — form and list grids switch to one column.
- Height up to 760 px — the study card shrinks so rating buttons fit.
- New layouts must define behaviour at 980 and 720 px.

## 4. Core elements

### Buttons

- Height 40 px, radius 11 px, font 13 px, weight 600.
- `btn-primary` — accent fill, `btn-ghost` — surface with a thin border, `btn-danger` — only for deletion.
- `btn-small` — 32 px for secondary actions in block headers, `btn-lg` — 46 px for the main screen action.
- Icon button — 36×36 px, radius 10 px, no border; an accessible label is mandatory via `aria-label`.
- A button must not be the only way to understand state: there is text or a hint next to it.

### Fields and forms

- Field label — 12 px, weight 600, colour `--text-soft`.
- Field — height 42 px, background `--surface-2`, border `--line`, radius 10 px, text 13.5 px.
- Hint — 11 px, `--muted`, one or two lines.
- A required field is marked with a dot next to its label, not the word “required”; optional fields are not labelled as optional.
- Two-column forms are only for short pairs of fields; long blocks go full width.

### Modals

- Regular modal — 480 px, wide — 640 px, with a side column — 1060 px.
- A modal closes on Escape and backdrop click; focus is trapped inside, and the background does not scroll.
- Header: title and short subtitle, close button on the right. Footer: actions on the right, main action last.
- The body scrolls separately; header and footer stay in place.
- `Ctrl+Enter` in the card form saves and moves to the next card.

### Modal with a side column

- Used when an entity has a main form and a related reference panel: card form + word forms.
- On the left is the regular form, on the right a column spanning the full window height.
- Window height is determined by the left part, not by the length of the reference list. The right column scrolls on its own.
- The right column scrollbar does not overlap the rounded corners: the scroll area is inset by 22 px at the top and bottom.
- Column width: 420 px for the forms editor, 460 px for card preview.
- For a new card form, the right column is open from the start for any template, even if it is empty: the form does not reflow when kanji, words, or forms appear. In the empty state, the block header and a calm hint are shown.
- At widths up to 980 px the column moves below the form and gets its own limited height.

### Search

- Search is a field in the sidebar with the placeholder “Search”, not a button and not a separate navigation window.
- Typing opens a separate “Search results” page: matching cards and matching texts. If another section is open, the app navigates there automatically.
- Cards are searched by word, reading, translation, note, mnemonic, and tags; texts — by title, source, story name, and body. For a Japanese query, card forms and text bodies are searched by lemma, reading, and part of speech: the result shows the match reason (“found by lemma …”), and the found fragment in the text is highlighted. Unknown words are searched by exact spelling, while ordinary text search by title, source, and story is preserved.
- A card from the results can be previewed and, if the deck is not a system deck, opened for editing. A text opens in reader form; going back returns to the results.
- “Cards” remains a section for bulk actions with its own filters: global search does not replace it.
- Navigating to another section clears the query. `Ctrl+K` expands the sidebar and focuses the field; pressing it again selects the query.

### Cards, lists, and empty states

- List row: surface, thin border, radius 11 px, padding 10–11 px; Japanese word — 18 px, weight 650.
- A deck card is a large block with a title, counters, and actions; do not turn it into a set of small buttons.
- An empty state explains what to do next in one phrase. No placeholder illustrations or jokes.
- Tags are compact chips; deleting a tag is available from the chip itself.

## 5. Screens and patterns

### Settings

- The settings page is divided into three tabs: “App”, “Learning”, and “Cards”. Tabs switch by click and arrow keys.
- Inside a tab are two independent columns (CSS multi-column). Cards keep their natural height and do not stretch to match the neighbour.
- Wide blocks (“Updates”, “Goals”, “Review intervals”) span both columns and always come first inside their tab.
- Reading order is top to bottom down the left column, then the right column. At widths up to 980 px one column remains.
- Settings are global: they are not duplicated at the deck or card level without an explicit request.
- The “Forms on the card” section contains two independent toggles: verb forms and adjective forms. Both are enabled by default.
- The toggles affect only the card back side during study. The forms editor, preview, and card data itself are not changed.
- If forms are hidden, the back side shows the word, reading, translation, and note as usual. There must be no empty back side.

### Study card (study)

- Width — up to 640 px, height — `clamp(360px, 58vh, 500px)`. At heights up to 760 px the card shrinks to 330 px.
- Front and back are one card with a 3D flip; radius 28 px.
- Back: reading large (`clamp(30px, 5vw, 46px)`, accent), translation 22 px, note in calm text.
- Word forms on the back are a compact block of 8 key forms, two columns:
  - labels 10.5 px, values 14.5 px;
  - heading 11 px, type — 11.5 px;
  - the block must not cause the card to scroll with the standard set of forms.
- Rating buttons — 64 px high, with a label and interval; four options, no extra confirmations.
- Space flips the card, keys 1–4 set the rating.

### Home and “Continue”

- Next to the main “Study” button on Home, a secondary “Continue: <name>” button appears only if there is a saved unfinished session. The name comes from the current deck or from the name of a custom set.
- Clicking immediately resumes the session from the saved card, together with the queue, position, stats, mistakes, and the chunk plan of the custom set. After normal completion the snapshot is cleared and the button disappears.
- The snapshot is saved after every transition to the next card (rating, “Again”, suspend, undo rating, restarting the session). Closing the session with the cross does not delete the snapshot; free browse neither saves nor overwrites the session.
- The snapshot is stored in `AppData.activeSession` in the separate `session` part (`kotoba-session.json` in Electron) and written synchronously without `.bak` rotation: on a crash or power loss, at most the last transition is lost, not the whole session. SRS progress continues to be written in batches.
- The button looks like a calm action; the only button highlighted by an attracting motion once a day is “Study all”. The “Continue” button must not compete with it for attention or turn into a new lure.
- The button disappears automatically: if cards or the deck were deleted, the session is empty, or the snapshot is corrupted, there is nothing to continue.
- We never remind: the button appears only when there is work for it and leads to where the session will actually continue. No notifications, badges, or “streak at risk”.

### Free browse

- The “Browse” entry sits on the deck page next to “Study”; preset and custom card sets have an eye icon, and the set builder has a “Browse” button. Browsing starts only after an explicit click.
- Cards are shown in the same visual style as during study: flip, speech, furigana, word forms. Order is the deck or set selection order; all cards are shown in the deck, including suspended and protected ones, without filtering by due date or status.
- No SRS ratings, timer, stats, progress bar, “session finished” screen, or editing tools. The header has only a calm `N / M` counter that does not push or turn pages by itself.
- Below the card are “Back” and “Next” buttons and a central “Flip”; at the edges of the list the navigation buttons are dimmed. Keys: `←` / `→` — move, Space or Enter — flip, `S` — speak, `Esc` — exit. Keys are not intercepted in input fields or while a modal is open.
- Browse does not change SRS, history, stats, streak, or `trackWork`; leaving returns to the deck page or wherever the set was opened from. This is not a separate “zen mode”: no backgrounds, music, timers, settings, or state saving.

### Verb and adjective forms

- The form set is curated, not “all possible”: 18 verb forms and 18 adjective forms.
- Forms are generated from the dictionary form. Only manual edits and the class/type are stored on the card.
- Class/type is determined automatically from the JMdict dictionary and, for words outside the dictionary, from the ending and kuromoji. It is always available for correction. Questionable forms are not shown without that ability.
- Changing the word, reading, or class recalculates forms and resets manual edits; a reset button is also available.
- In the editor, the dictionary form is not duplicated if it matches the card word. If the word is in a different form, the dictionary form is shown as a separate row.
- For い-adjectives, the “attributive” form matches the dictionary form and is therefore not shown; for な-adjectives it is shown.
- While the user is typing the word, the forms column is empty: forms are not built from an unfinished or indirect word.
- Base-form checking runs when input ends (blur). The suggestion appears in the right column, not below the word field, so the form does not change height.
- Input is not changed without confirmation. When there are several candidates, a radio choice is offered.
- A word, verb, and adjective have a kana form and an optional kanji form. `front` is the main form for search, connections, and old data.
- Script in study is chosen globally: kana, kanji, or both forms. If the selected form is missing, the available one is shown; the second form is displayed nearby but does not replace the main one.
- Verb and adjective forms are built from the selected script. Manual edits apply to the main form; kana forms are generated.
- System kana is a separate deck with the `system` flag. It has no own limits but stores “table / random” order. Character cards cannot be edited, moved, or deleted; only the mnemonic and note can be changed.
- If the user keeps the entered form, forms are built from the selected base form, and the translated form is labelled in the translation, for example “(polite form)”.
- If the word does not match the template, forms are not built. The right column shows a calm message suggesting a template change.
  - Part of speech is checked against the full JMdict dictionary: by the exact word or the base form of an inflected word. Kuromoji is responsible only for the base form, not for the part of speech.
  - If the dictionary allows several parts of speech and the selected one is not among them, “Different parts of speech are possible” is shown with a list. Forms are not built, and the user chooses the template.
  - If the word is not in the dictionary, part of speech is not asserted: a neutral marker is shown, and forms are built as before.
  - A verb and an adjective suggest each other.
  - For other words the template is chosen by spelling: hiragana only or katakana only — “Kana”, exactly one kanji — “Kanji”, otherwise — “Word”.
- The “Kana” template is not checked: anything can be written in it; templates differ in appearance.
- The “Word” template accepts anything and never blocks saving, but shows a quiet suggestion in the right column when the dictionary unambiguously knows the word as a verb or adjective/na-adjective. It does not switch the template automatically, does not appear for nouns, ambiguous words, other parts of speech, or unknown words, and disappears when the template changes.
- The “Phrase” template is for set expressions: phrase, reading, natural and literal translation, politeness, situation, expected response, note, and tags. In study and browse the phrase is shown on multiple lines, without giant `FitText`; on the study back side the reading, natural translation, and politeness and situation as separate “Label: value” lines are visible. The literal translation and expected response are not shown on the back side so as not to overload the card. The phrase reading is not filled automatically: the token hint opens via a button and is applied only by user choice without changing the “Phrase” field. When reading a phrase, words are separated by spaces and punctuation is omitted so a long entry can be read. In the reader and translation workspace, a phrase can be created via “Create phrase”; the note is not filled automatically.
- The “Kanji” template has its own right column: readings and “Words with this kanji”. Readings contain only kana: transcription is not duplicated. Auxiliary signs and the あ/ア toggle are hidden in a popover behind the `⋯` button (and open on right click), so the row does not change height. The word field must contain exactly one character; otherwise “Word” is suggested.
- Each reading has a type: on, kun, or nanori. The type is determined from KANJIDIC2 immediately after kana input, can be corrected manually, and does not affect SRS. If the type is unknown, it stays unknown rather than being guessed.
- In a new kanji card, after entering the character, on/kun/name readings are filled from KANJIDIC2 as separate rows with types and transcription. When the character changes, untouched auto-readings are replaced; manual edits, readings from text, and existing cards are not overwritten.
- In card preview and on the study back side, the type is shown with a small “on”, “kun”, or “name” label.
- “Words with this kanji” are “Word”, “Verb”, and “Adjective” cards containing the character. The list is computed from the collection; no separate links are stored: create, change, or delete a card — the list updates.
- In kanji card preview, in the “Words with this kanji” block next to the heading are two icons: the book starts a “Reading” session, the pencil starts “Writing”. The session includes all non-suspended cards from this list across all decks, in panel order; daily limits and session size are not applied. If all words are suspended or launch is unavailable, the icons are inactive. The edit form does not have these actions: it must not close for study and lose unsaved edits.
- A words-with-kanji session is a regular study session: the same ratings, SRS, history, stats, results screen, suspending, undo, and saving for “Continue”. The title is “Words with {kanji}”, and `relatedKanji` is stored in the snapshot; “Study again” after completion rebuilds current words with that kanji.
- In the horizontal row of a kanji card inside a deck, the reading and writing icons sit immediately to the right of the speech button, before the character itself. They exist for every kanji row; if there are no words to study or launch is unavailable, the icons stay in place and become inactive. A thin vertical separator sits before the preview eye icon; the state marker remains to the left of the actions and is aligned across all rows.
- The “Add word” button opens the regular new-card form: default template “Word”, deck selection, and the word field prefilled with the kanji. The word must contain kanji; after saving it appears in the list.
- Old free examples are no longer supported: they are not in the form and are discarded on load. Built-in kanji-deck examples were removed — the same words now come from “Word”, “Verb”, and “Adjective” cards.
- Word breakdown: for the “Phrase” template and a multi-word “Word”, the right column shows the entry's words with lemma, reading, part of speech, and card status. Endings and function parts stay with the word, compound verbs with `する` are glued together (`勉強します` → `勉強する`), and particles are hidden; “です” is shown separately without a create-card suggestion. An existing card opens in preview, a missing one opens the regular form with prefill. An unknown word stays clickable but without a part of speech. An ordinary word still shows kanji on the right.
- Back-links: for the “Word”, “Verb”, and “Adjective” templates, the right column shows kanji cards that occur in the word. Kanji go in order of appearance without duplicates; one card is shown per character — from the current deck or the earliest one. If there is no card, the character is dashed and suggests creating one. Creation opens the regular kanji form with the character prefilled. For verbs and adjectives the block sits above forms.
- When creating a kanji card from a word (including from breakdown and preview), the deck is not filled from the source card: the “Deck” field is empty and required, and only kanji decks are listed. The user deliberately chooses where to save the new card; word and kanji decks are not mixed. The deck-name row under the form heading reserves space even when no deck is selected, so the form does not jump when it appears.
- The character field in the “Kanji” template is a 112 px square with a large character. The “Kanji” template is unavailable in the selector if another template is selected and the word does not contain exactly one character.
- After accepting the base form, a source form that is not in the standard set is saved in “Observed forms” and is visible in the card editor and preview.

### Card form

- Fields and order depend on the template, but the structure is the same: preview, template, word/reading, translation, service fields, note, tags.
- A placeholder in a field is appropriate only when it gives instructions for filling it in or explains the field's logic. A placeholder must not be an example value like `mizu`, `water`, or `Thank you for your work`: such values look like already entered data and confuse the user. The field's meaning is defined by its label; an instructional hint is acceptable, for example for tags.
- For “Word”, “Verb”, and “Adjective”, fields go like this: “Kana spelling” and “Kanji spelling” on one row, below “Reading”, then the translation.
- The “Kana spelling” field is quiet: no hiragana/katakana toggle and no extra-signs panel. Romaji/Cyrillic input still turns into kana.
- The “Kanji spelling” field is optional and has no explanatory text below it.
- JLPT and frequency are not stored or shown at the card level.
- There are no explanatory paragraphs under the template selector and word field — they were removed as unnecessary noise. The template description remains when creating a deck.
- For a new card, the right column is open from the start and does not appear suddenly during input: for “Word” — kanji cards or breakdown of a multi-word entry, for “Phrase” — word breakdown, for “Verb” and “Adjective” — forms, for “Kanji” — readings and words. The left form stays the same as for other templates.
- If there is no data for the right column yet, it stays in place with a heading and an empty hint (“Enter a word — kanji from it will appear here”, “There is no kanji in this word”, “There are no words to break down here”). The appearance of the first block does not change window width or recreate the column.
- Forms column: heading and reset always; hint, class/type selector, and form fields — when forms are built.
- Class/type is stored in the card and survives reopening.
- The base-form suggestion is a block in the right column, not a separate window and not part of the main form: heading, value or radio choice, and “use” / “keep as is” buttons.

### Importing cards from CSV

- The list of mapping fields is built from template capabilities: “Phrase” has `literal`, `situation`, `expectedResponse`, and `politeness`; word-like templates have card fields “Kana spelling” (required) and “Kanji spelling” (optional) instead of the “Word” field, from which `front`, `kanaForm`, and `kanjiForm` are assembled; verb and adjective also have class, manual forms, and `observedForms`; all have `mnemonic`. Old CSVs with a `front` column import as before: its value can be placed in the required “Kana spelling” field.
- The preview shows filled template fields and all kanji readings with types: for a phrase — its contextual fields, for a word — spellings and reading, for kanji — readings with types. Rows are paginated (20 per page), filtered by “All / New / Duplicates / Errors”, and searched by content; only the current portion is rendered per page.
- Kanji readings can be specified in one “Readings” column in the format `kana:type; …` (`on`, `kun`, `nanori`) or in the old `readingKana`/`readingTranscription` columns. If the type is omitted, it is determined from KANJIDIC2; if readings are missing, they are filled from KANJIDIC2. Empty columns do not create empty readings.
- When updating an existing card, only mapped fields change. For kanji readings, existing additional readings are preserved and new ones are added by default; the “Replace” choice replaces the whole list.
- Row validation follows template rules: the main spelling and translation are required (for kanji, translation or reading is accepted), the “Kanji” template requires exactly one character, reading types `on | kun | nanori`, politeness and verb/adjective classes, and the form record format are checked. Blocking errors prevent importing the row and are explained next to it; soft warnings (spelling unlike kana, missing reading, unrecognized form records) are shown but do not block the row. The preview summary shows counts of new rows, duplicates, errors by type, warnings, and the final “will be added / updated / skipped” plan.
- Duplicates are searched across the whole collection, not only the target deck, and between rows of the same file through `findDuplicateMatches`: forms of one word by lemma/entry/reading/part of speech are considered duplicates, homonyms with different meanings are not. The preview shows the match target (card, its deck, or file row) and the reason. The global action and per-row override are preserved.
- Safe updating changes only mapped non-empty cells; an empty cell does not erase a filled field. The template does not change by default — an explicit checkbox is required. Tags, kanji readings, and observed forms are merged by default and can be replaced entirely on request. Before import, the preview shows the list of changed fields and the “before → after” difference; ID, SRS, order, and other unmapped fields are preserved.
- File encoding is detected automatically (UTF-8, UTF-16 with BOM, Shift-JIS/CP932, EUC-JP, Windows-1251) and can be selected manually next to the delimiter. Under the settings, the detected/selected encoding and a sample row are shown; changing encoding, delimiter, or template recalculates the table and restarts auto-mapping.
- Columns are auto-mapped by headers, ignoring case, spaces, BOM, `_`/`-`, and parentheses. Recognized fields are marked in the mapping list; manual selection is not overwritten by auto-mapping. The first row is conservatively detected as a header, and the toggle remains authoritative. If there are no headers, an order hint and a confirmation button are shown — without silently filling required fields.
- Reading and form auto-fill is enabled by default and can be disabled with a checkbox. For a word with kanji, an empty reading and `kanaForm`/`kanjiForm` are filled from the dictionary and analyzer, and verb/adjective classes from the dictionary; for a phrase, the reading is assembled from tokens with spaces according to the selected transcription. Values explicitly specified in CSV are not overwritten; unknown words remain without an invented reading and part of speech. KANJIDIC2 rules apply to kanji. In the preview, auto-filled fields are marked separately, and import is unavailable while calculation is running.
- Before applying an import, one snapshot of current data is kept in memory (in Electron, also the file `kotoba-before-import-*.json`). The post-import notice includes “Undo import”, which restores decks, cards, progress, and the created deck; the snapshot is one per session and is cleared after undo or progress reset. If the safety copy could not be created, the import is not applied until the user confirms continuing without a copy.
- The paste area accepts a table from Excel or Google Sheets: it goes through the same `parseDelimited`, so tabs, quotes, and line breaks inside cells are parsed correctly. A paste is added to the queue as a regular file.
- When multiple files are selected, they enter the queue with name, row count, and status (`pending`, `in progress`, `imported`, `error`). Files are processed sequentially: after confirming the current one, the next opens automatically; an error in one file does not lose the others. Shared template, encoding, delimiter, header, and auto-fill settings are set when adding and copied to pending files by the “Apply settings to all” button; each file can still change them separately.

### Exporting cards to CSV

- In “Data → Backups” there is an export of one deck or all cards to CSV. The button shows the number of cards and is disabled for an empty set.
- The file is written in UTF-8 with BOM and CRLF so Japanese text opens correctly in Excel and Google Sheets; in Electron a save dialog is used, in the browser a download.
- Columns are chosen for the templates in the set: base `template`, `front`, `reading`, `meaning`, `note`, `tags`, `mnemonic`; word-like cards add `kanaForm`, `kanjiForm`; phrases — `literal`, `situation`, `expectedResponse`, `politeness`; verbs and adjectives — classes, manual forms, and `observedForms`; kanji — `readings` in the format `kana:type; …`. There are no legacy `jlpt` or `frequency` columns in export.
- Headers are compatible with import auto-mapping. For word-like cards, the `front` column contains the kana spelling (or the main spelling if there is no kana), so export round-trips through import without losing `front`/`kanaForm`/`kanjiForm`, kanji readings, phrase fields, or forms. The `template` column preserves the template for archives and spreadsheets.

### JSON deck transfer

- Importing `.kotoba-deck.json` opens a preview: deck template, card distribution by template, number of damaged cards, and a list of cards with checkboxes. You can select all cards, new cards only (without found duplicates), or choose manually.
- Duplicates are searched across the whole collection through `findDuplicateMatches` with the match reason. For adding to an existing deck, `skip` / `update` / `add` actions are available; updating preserves ID, deck, order, SRS, creation date, and suspension of the existing card. New cards get new IDs and start study from scratch.
- The import target is either a new deck (as before, with a unique name) or an existing unprotected deck. When adding to an existing deck, its name, template, and settings do not change; protected decks are not offered and are rejected in the domain function.

### Cards from text

- In the reader's “Cards” mode, clicking a word opens breakdown; the “Create card” action builds a proposal from `WordHint`. Manual selection remains for kanji/kana and as a fallback.
- In translation, the first approach works through selecting a word and the context menu; analysis of the selected fragment builds the same card proposal.
- Before the form, a deck selection is shown. Decks are filtered and grouped by template:
  - one kanji — kanji decks only;
  - verb — verb decks first, then other decks except kanji;
  - adjective — adjective decks first, then others except kanji;
  - other words — word decks first, then verb and adjective decks.
- Groups in the dropdown are separated by a visual rule; protected system decks are not offered. If there are no suitable decks, a calm message is shown.
- The deck is not preselected: the field is empty, and “Next” is unavailable until the user explicitly chooses.
- The form opens with prefilled template, base form, kana/kanji, and reading; a single kanji gets on/kun readings. The note remains empty: the found form and source are not copied into it. The “About the word” hint is not shown in the form.
- For a phrase in the reader and translation, the selected fragment or sentence can be opened with “Create phrase”. The form receives the phrase and selected deck, the note stays empty; card origin is not stored. If the whole sentence is selected and it already has a translation, the translation is placed in “Natural translation”. A duplicate by normalized phrase does not open a new form: in the reader the existing card is shown, in translation the list of found cards is shown. After saving the phrase, a manual mark of the selected fragment appears in the text.
- A card from text does not create an automatic back-link to the text.
- Glosses in “Text” mode are created through the selection context menu. The eye icon is shown only when glosses exist; gloss creation is disabled while the eye is off. A known-word gloss is stored by lemma and entry and highlights all its forms in the original spelling, without mixing homonyms or different parts of speech; removing the gloss removes all forms.

### Reading hints in the form

- For a new “Word”, “Verb”, or “Adjective” card, when dictionary readings exist, an accent section with a white hint icon and a clean joint without a dividing line appears on the right inside the “Reading” field. The form height does not change. Hints are not inserted automatically and do not overwrite entered reading.
- The compact extra-signs button in the “Kana spelling” field repeats the geometry of the hint section but is calmer in weight: a light accent background and an accent three-dot icon.
- Clicking the icon opens a small hint over the form: readings as buttons, kana and transcription in the current setting — on separate rows; common readings come first and are highlighted with a soft accent. All real readings are shown, even if there are several. The hint closes on Escape, click outside, and after selection.
- Choosing a reading fills “Kana spelling” and “Reading”; if kanji were entered in the kana field, they move to “Kanji spelling”. The word spelling itself is not rewritten.
- If a word is usually written in kana, the hint shows a separate “Usually written in kana” marker, but the spelling stays unchanged.
- For an unknown word and kana input, the icon is not shown; reading stays empty until the user enters it. If a word has no separate entry but the analyzer recognized a lemma and form reading (`優しさ` from `優しい`), the hint still appears — the reading is assembled from tokens rather than invented for a completely unknown word.

### Furigana

- The “Furigana” setting lives on the “Learning” tab and has three modes: “Hide” (default), “On button”, and “Always”. It is shared by cards and the reader and does not change data.
- Reading is shown in small text above kanji, tight to the word; there is no reading above kana or furigana signs. In cards it is calm `--muted`; in continuous text of the reader and translation it is a muted rose-accent shade so the reading does not blend with the main text. If the reading cannot be distributed over kanji, it is shown in parentheses beside the word rather than above it.
- In study and card preview, furigana appears on the Japanese side; for kanji cards the first reading is used, for words the kana form or card reading. In study, a separate narrow row at the top of the card is reserved for the reading: the word and its reading do not share one area and are not clipped for a long word.
- In the reader and translation, furigana is built from tokens of known words; the source text and selection do not change. Token markup is preserved even when furigana is hidden, so enabling and disabling does not change line breaks. In “On button” mode, a toggle is available directly on the card in study (a “Furigana” button next to the mnemonic icon; in writing mode, on the back side with the Japanese answer), in card preview, and in the reader header; the active state is a soft accent background.
- Hidden furigana takes no space and creates no visual noise: before the setting is enabled, the interface looks as before. When enabled, the reading is drawn over the text and does not shift or scale the main text. Kanji with shared furigana are not broken by line wrap: a long word in study shrinks as a whole so the reading stays above it.
- The separate setting “Only above unknown kanji” (`furiganaUnknownOnly`, off by default) filters readings on top of the selected `off` / `button` / `always` mode; in `off` it does not enable furigana by itself. A character is considered known by the same kana-map criterion as the “Known characters” set, and the index is recalculated from the current cards. Readings above fully known kanji segments are hidden while markup, `textContent`, and selection offsets stay unchanged; in a word with several kanji, only fully known segments are hidden.

### Card preview

- For cards with forms, preview is horizontal: word and metadata on the left, forms on the right.
- Width — 1060 px, height — about 600 px; forms in the right column 460 px, two columns, labels 11 px, values 16 px.
- The height is chosen so the standard set of forms fits without scrolling. On narrow screens the column collapses.
- For cards without forms, preview stays compact (480 px).

### Kana map

- Cell colour shows the last rating, not just the interval:
  - white — the card has not been introduced yet;
  - red — “Again”, “Hard”, or the card is overdue;
  - blue — “Good”;
  - green — “Easy”.
- Rating buttons on hover: “Again” — red, “Hard” — amber, “Good” — blue, “Easy” — green.
- For old cards without a last rating, status is derived from the interval: less than a day — red, less than three days — blue, further — green.
- An overdue card is always red, even if the last rating was “Easy”.
- Closing a session without a rating does not change card status.
- If one card remains in the session and “Again” is pressed, the rating is applied, the session ends, and no duplicate is created.

### Review intervals

- The setting is global: not at the deck or card level.
- Presets “Gentle”, “Standard”, “Intensive”, and “Custom” change all values at once; any manual edit switches to “Custom”.
- You can configure the first intervals for new cards, the maximum interval, interval growth (slow / normal / fast), and the behaviour of “Hard” and “Easy” using plain categories: hardly grows / a little / noticeably and small / normal / large bonus.
- Changes apply only to future ratings; already scheduled reviews are not recalculated.
- The Standard preset repeats the previous SRS behaviour: 10 minutes, 12 hours, 1 day, 3 days, and a maximum of 365 days.

### Card sets

- “Known characters only” checks the card spelling: every kana and every kanji must be green on the kana map. Kanji use the same rule as kana.
- If a character has no card, it is considered unknown. Punctuation and Latin letters are ignored; small signs (`ゃ`, `っ`), `ー`, and `々` do not require a separate card.
- The filter works for all card types; additional filters (deck, type, JLPT, tag) narrow the selection further.
- The “Known characters” preset runs all matching cards; a saved set stores this condition together with the other filters.

### Kanji without cards

- The list of kanji that appear in word-like cards but do not yet have a kanji card is built on the fly from the collection. There are no separate markers, registries, or links in the data: create a kanji card — the character leaves the list automatically.
- The entry is a horizontal bar under the tabs on the “Kanji” tab in “Decks”: styled as a deck card with a white underlay and an accent stripe on the left, not as a warning. If there are no such kanji, the bar is not shown.
- The overview screen: a summary of character and word counts with a semi-transparent watermark character on the right, rows with the character itself, word count, and examples. Each row has “Show words” and “Create card” actions.
- “Show words” opens a modal with all words containing this kanji without leaving the overview screen; a word from the modal (like an example in the row) opens the regular card preview. “Create card” opens the kanji form with the character prefilled and a required kanji deck selection.
- The empty state is calm: when all kanji from words already have cards, a short message is shown instead of the list.

### Card browser

- Selection is preserved after a bulk action so several operations can be performed in a row.
- If an action removes cards from the current filter, selection is pruned: the counter does not show invisible cards.
- The list is the main unit of work; template and status are shown next to the word.
- Bulk actions go through selection and a compact menu, without a modal for every action.
- Template change is a dropdown in the actions panel, not a separate window.

### Statistics

- The Statistics screen uses only the green palette: the activity heatmap scale `--heat-0`…`--heat-4` and the semantic `--green`. Token values are listed in the palette table above; light and dark themes use their own values for the same tokens.
- The activity chart uses the heatmap scale for its segments and legend: reading — `--heat-2`, input — `--heat-3`, writing — `--heat-4`. The stacked segments are flat fills without gradients or outlines.
- The weekly recap and upcoming-week bars use `--heat-3`; empty values use `--line`.
- The activity calendar uses the full `--heat-0`…`--heat-4` scale for activity levels.
- Progress indicators, completion states, and positive deltas use `--green`.
- Additional statistics: the 30-day pace (average reviews and time per active day, new cards per week, share of active days), card breakdown by template, average time per review in the all-time totals, and per-deck activity for the last 30 days with the last studied date.
- Exceptions are allowed only when colour carries its own meaning: the deck colour in the deck list, or another colour determined by the logic of the coloured element (a semantic status, an accent highlight of a state). For example, the streak flame at the top keeps its accent colour. Colour on this screen is not used decoratively.

## 6. Texts and tone

- The tone is calm and neutral. No exclamation marks, pressure, “come on!”, or promises.
- Micro-labels are uppercase; regular hints are lowercase and short.
- Errors explain exactly what is wrong and what to do. No codes or technical wording.
- We do not promise “you will learn it in a week” and do not compare the user with others.

## 7. Accessibility and keyboard

- Visible focus — `2px` accent colour with a 2 px offset.
- All icon buttons have an `aria-label`; clickable elements are semantic buttons, not `div`s.
- Modals trap focus and close on Escape.
- Main scenarios are available from the keyboard: flipping the card, ratings, saving the form, and search.
- In the reader, words form one tab stop per text: arrow keys move between words, and Enter or Space opens the hint; particles, punctuation, and spaces are not separate buttons.
- Card underlines in the reader alternate colour: odd ones use the main text colour (`--text`), even ones use system red (`--accent`); thickness `4px`, dashed. This keeps adjacent words from merging into one line.
- Text contrast is no lower than comfortable; `--muted` is not used for long body text.

## 8. Decision log

### 1–2 December 2026

- Card templates: fields and the back side depend on the template; the template is stored on the card, and a deck has a default template.
- Bulk template change is a dropdown in the card browser.
- Verb forms: curated 18 forms, godan/ichidan/する/来る classes, heuristics + exception list, editable class, only edits stored.
- Adjective forms: curated 18 forms, い/な type, exceptions `いい`, `きれい`, `嫌い`, editable type.
- The forms editor is moved to the right column of the card modal; old template hints and word fields are removed.
- The height of a modal with a column is determined by the form, not by the list length; the column scrolls, and the scrollbar is inset from the rounded corners.
- Study card back side: 8 key forms, larger labels (10.5/14.5), taller card (up to 500 px), no scrolling.
- Card preview: forms on the right, two columns, 11/16 fonts, horizontal layout, no scrolling at normal height.
- Form visibility settings: two global toggles (verbs and adjectives), enabled by default; they hide only the block on the study back side.
- The settings page is moved to two independent columns: cards no longer stretch to the neighbour's height, and wide blocks span both columns.
- Kana map: four statuses — new / due / in progress / learned. Colour follows the last rating: “Again” and “Hard” — red, “Good” — blue, “Easy” — green; overdue is always red. Rating “Again” on the last card finishes the session without a duplicate.

### 6–7 December 2026

- Card sets: the “Known characters only” filter and the “Known characters” preset use the same green-status rules as the kana map.
- SRS intervals are moved to global settings with presets; the standard preset preserves previous behaviour, and changes do not touch already scheduled reviews.
- Numeric SRS coefficients are replaced with human growth categories so settings can be understood without knowing formulas.
- Settings are organized into “App”, “Learning”, and “Cards” tabs; wide blocks sit at the top, and SRS fields align by rows.

### 15 December 2026

- Cards from text: the deck is not preselected, decks are grouped by template, the note is not auto-filled, and no back-link to text is created.
- Text glosses: the eye is hidden when there are no glosses, glosses are created through the selection context menu and are disabled while the eye is off.
- Reading hints in the card form: an accent section with an icon in the “Reading” field and a popup hint; common readings first, multiple readings, a separate “usually in kana” marker; fields change only by explicit choice.

### 16 December 2026

- Furigana: hidden by default, enabled in settings (“On button” / “Always”); readings are rendered in calm `--muted` above kanji and do not change the source text.

### 18 December 2026

- Free browse: cards of a deck or set are flipped through without ratings and without affecting SRS; the study card is reused, only navigation and flip are below, the counter is calm, and there is no completion screen.

### 19 December 2026

- The right column of a new card form is open from the start for all templates, even when empty: for “Word” and “Phrase” it no longer pops in during input or makes the form jump.
- CSV import received template fields (phrase, word spellings, mnemonic, classes, and forms) and multiple kanji readings in one column with types, a preview, and an “add/replace” choice on update.
- Import connected the unified duplicate engine across the whole collection and file rows, safe updating of only mapped fields with a change preview, and reading Japanese encodings CP932/EUC-JP with manual selection.

### 20 December 2026

- The import tab “Kana” was renamed to “Words”; the separate `csv-import-screen` was removed from the backlog.
- CSV import received header-based column auto-mapping, reading and form autofill marked in the preview, import undo through a shared data snapshot, and a safety copy in Electron with confirmation when copying fails.

### 21 December 2026

- CSV import received row validation by template with blocking errors, soft warnings, and a summary by error type.
- Import preview became full-featured: paginated list, “All / New / Duplicates / Errors” filters, row search, template-aware view, and final import plan before confirmation.
- Creating a kanji card from a word, verb, adjective form, or preview no longer fills the source word's deck: the form opens with an empty required choice and shows only kanji decks.
- CSV import received clipboard table paste and a queue of multiple files with per-file settings and sequential processing; JSON deck import — preview, card selection, adding to an existing deck, and duplicate handling.

### 23 December 2026

- Added “Kanji without cards” overview: entry from the “Kanji” tab in “Decks”, a list of characters without cards computed from words, word examples, a words modal, and kanji card creation without leaving the overview screen.
- Added CSV card export (a deck or all cards) with UTF-8 BOM and import-compatible columns, and a “Continue” button for the last studied deck; the export format round-trips through import, and `lastDeckId` is stored as an optional settings field.
- Full session restore replaced `lastDeckId`: an unfinished session is saved as a snapshot after every transition to the next card, survives closing, crashes, and restarts, and the “Continue” button is hidden after normal completion.
- From the “Words with this kanji” block in card preview, a reading or writing session can be started with all words, verbs, and adjectives containing this character; launch was removed from the edit form.

### 24 December 2026

- Statistics uses only the green palette of the activity heatmap (`--heat-0`…`--heat-4`) and `--green`; exceptions are deck colour and colours determined by the logic of the coloured element. The activity chart uses `--heat-2` for reading, `--heat-3` for input, and `--heat-4` for writing; weekly recap and upcoming-week bars use `--heat-3`. Gradients and dotted outlines on statistics bars were removed.

## 9. Checklist for a new UI

- Existing tokens and components are used; there are no new accent colours.
- Text is no smaller than 10 px; form labels and values are no smaller than the accepted minimums.
- Light and dark themes are checked.
- 980 and 720 px are checked; it is clear what collapses and what scrolls.
- There is no unnecessary scrolling where content should fit.
- There are no appearance settings that break the layout.
- Animations do not interfere and are disabled with `prefers-reduced-motion`.
- Texts are short, without pressure or promises.
- The decision is recorded in this document if it changes rules, not only fixes a bug.
