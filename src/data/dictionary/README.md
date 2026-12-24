# Part-of-speech dictionary index

These files are generated. Do not edit them by hand.

- `core.json` — spelling and reading → packed number: word kinds, conjugation class,
  features, and the main JMdict entry ID.
- `variants.json` — entry IDs for words that have several common variants
  (`はし`, `こう`, and similar).
- `readings.json` — reverse index “entry ID → readings”: an array of pairs
  `[kana, common_form]`, where the second element is `1` for the common form.
  Common readings come first; search markers `sk` are not included.
- `manifest.json` — source, version, checksums, and file sizes.

The packed number format is described in
[`src/lib/analysis/pos-dictionary-format.ts`](../../lib/analysis/pos-dictionary-format.ts).

## Rebuilding

```bash
npm run dictionary:build
```

The command downloads the pinned archive, verifies its SHA256, and builds the index.

If the archive is already downloaded:

```bash
npm run dictionary:build -- --zip path/to/jmdict-eng-3.6.2+20261208010459.json.zip
```

If you have extracted JSON:

```bash
npm run dictionary:build -- --source path/to/jmdict-eng-3.6.2.json
```

With `--source`, the archive checksum is not verified; for a regular build,
use `--zip` or the command without arguments.

## Source and license

The index is built from **JMdict** via
[jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
JMdict is distributed under the
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) license.
The derived index is distributed under the same license.

Build and index format: `scripts/build-pos-dictionary.mjs` and
[`src/lib/analysis/pos-dictionary-format.ts`](../../lib/analysis/pos-dictionary-format.ts).
