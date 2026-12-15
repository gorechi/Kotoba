# Словарный индекс частей речи

Это сгенерированные файлы. Не редактируйте их вручную.

- `core.json` — написание и чтение → упакованное число: виды слова, класс спряжения,
  признаки и номер основной статьи JMdict.
- `variants.json` — номера статей для слов, у которых несколько частотных вариантов
  (`はし`, `こう` и подобные).
- `readings.json` — обратный индекс «номер статьи → чтения»: массив пар
  `[кана, частотная_форма]`, где второй элемент равен `1` для частотной формы.
  Частотные чтения идут первыми; поисковые пометки `sk` не включаются.
- `manifest.json` — источник, версия, контрольные суммы и размеры файлов.

Формат упакованного числа описан в
[`src/lib/analysis/pos-dictionary-format.ts`](../../lib/analysis/pos-dictionary-format.ts).

## Пересборка

```bash
npm run dictionary:build
```

Команда скачает зафиксированный архив, проверит SHA256 и соберёт индекс.

Если архив уже скачан:

```bash
npm run dictionary:build -- --zip path/to/jmdict-eng-3.6.2+20261208010459.json.zip
```

Если есть распакованный JSON:

```bash
npm run dictionary:build -- --source path/to/jmdict-eng-3.6.2.json
```

При `--source` контрольная сумма архива не проверяется; для обычной сборки
используйте `--zip` или команду без аргументов.

## Источник и лицензия

Индекс построен из **JMdict** через
[jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
JMdict распространяется по лицензии
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
Производный индекс распространяется по той же лицензии.

Сборка и формат индекса: `scripts/build-pos-dictionary.mjs` и
[`src/lib/analysis/pos-dictionary-format.ts`](../../lib/analysis/pos-dictionary-format.ts).
