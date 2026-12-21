import type { IconName } from '../components/Icon'
import type { Route } from '../types'
import { HELP_ES } from './help-guides.es'

type HelpSection = 'system' | 'learning'

export interface HelpText {
  ru: string
  en: string
}

interface HelpStep {
  title: HelpText
  text: HelpText
  tip?: HelpText
}

export interface HelpGuide {
  id: string
  section: HelpSection
  icon: IconName
  title: HelpText
  description: HelpText
  time: HelpText
  intro: HelpText
  steps: HelpStep[]
  note?: {
    title: HelpText
    text: HelpText
  }
  target?: {
    label: HelpText
    route: Route
  }
}

const L = (ru: string, en: string): HelpText => ({ ru, en })

const step = (
  ruTitle: string,
  enTitle: string,
  ruText: string,
  enText: string,
  tipRu?: string,
  tipEn?: string,
): HelpStep => ({
  title: L(ruTitle, enTitle),
  text: L(ruText, enText),
  tip: tipRu && tipEn ? L(tipRu, tipEn) : undefined,
})

/** Текст инструкции на языке интерфейса, с английским запасным вариантом. */
export function helpText(value: HelpText, language: string): string {
  if (language === 'es') return HELP_ES[value.en] ?? value.en
  return value[language as keyof HelpText] ?? value.en
}

export const HELP_GUIDES: HelpGuide[] = [
  {
    id: 'custom-study',
    section: 'learning',
    icon: 'bookmark',
    title: L('Создание своих наборов', 'Creating custom study sets'),
    description: L(
      'Как собрать личный набор карточек под конкретную цель.',
      'How to build a personal study set for a specific goal.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Набор — это сохранённые правила, а не копия карточек. Котоба каждый раз заново выбирает карточки, которые подходят под фильтры. Поэтому новые подходящие карточки появляются в наборе автоматически.',
      'A study set stores rules, not copies of cards. Kotoba rebuilds the selection from your current cards every time you start it, so new matching cards appear automatically.',
    ),
    steps: [
      step(
        'Откройте главную',
        'Open the Home screen',
        'В боковом меню выберите «Учить». Найдите блок «Наборы карточек»: в нём есть готовые наборы и ваши собственные.',
        'Choose Study in the sidebar. Find the Custom study section: it contains preset sets and your own sets.',
      ),
      step(
        'Нажмите «Создать»',
        'Click Create',
        'Откроется конструктор набора. Здесь задаются название и правила отбора карточек.',
        'The set builder opens. Here you choose a name and the rules for selecting cards.',
      ),
      step(
        'Придумайте название',
        'Give the set a name',
        'Например, «Кандзи перед сном» или «Ошибки за неделю». Без названия сохранить набор нельзя.',
        'For example, “Kanji before bed” or “Mistakes this week”. A name is required to save the set.',
      ),
      step(
        'Выберите правила',
        'Choose the rules',
        'Колода, статус, тип, тег и размер набора. Статус «просроченные» выбирает карточки, которые уже ждут повторения; «новые» — ещё не изученные; «ошибки» — карточки с оценкой «Снова» за последние 7 дней.',
        'Deck, status, type, tag, and set size. “Overdue” picks cards already waiting for review, “New” picks cards not introduced yet, and “Mistakes” picks cards rated Again in the last 7 days.',
      ),
      step(
        'Включите изученные знаки',
        'Enable known characters',
        'Отдельный фильтр оставляет карточки, где все каны и кандзи уже зелёные на карте каны. Кандзи считаются изученными по тому же правилу, что и кана. Такой же готовый набор есть среди готовых.',
        'A separate filter keeps cards whose kana and kanji are already green on the kana map. Kanji follow the same rule as kana. There is also a preset set with this condition.',
      ),
      step(
        'Проверьте счётчик',
        'Check the counter',
        'Под фильтрами видно, сколько карточек подходит. Если карточек 0, ослабьте фильтры или выберите другую колоду.',
        'The builder shows how many cards match. If the count is 0, relax the filters or choose another deck.',
      ),
      step(
        'Сохраните или начните',
        'Save or start',
        '«Сохранить» добавит набор в группу «Мои наборы». «Начать» запустит его сразу, без сохранения.',
        'Save adds the set to My sets. Start runs it immediately without saving.',
      ),
      step(
        'Управляйте набором',
        'Manage the set',
        'Клик по карточке запускает набор. Карандаш меняет название и правила, корзина удаляет набор. Сами карточки при этом остаются в колодах.',
        'Click a set card to start it. The pencil edits its name and rules; the trash icon deletes the set. The cards themselves stay in their decks.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Готовые наборы помечены замком: их нельзя изменить. Наборы не учитывают дневные лимиты колод — это режим свободной практики.',
        'Preset sets are marked with a lock and cannot be edited. Custom sets ignore daily deck limits — they are a free-practice mode.',
      ),
    },
    target: {
      label: L('Открыть главную', 'Open Home'),
      route: { name: 'home' },
    },
  },
  {
    id: 'cards-screen',
    section: 'learning',
    icon: 'layers',
    title: L('Работа с карточками на экране «Карточки»', 'Working with cards on the Cards screen'),
    description: L(
      'Поиск, фильтры, массовые действия и уход за карточками в одном месте.',
      'Search, filters, bulk actions, and card maintenance in one place.',
    ),
    time: L('4 минуты', '4 min'),
    intro: L(
      'Экран «Карточки» показывает все карточки из всех колод. Здесь удобно найти нужное, навести порядок в тегах и колодах, приостановить карточки или вернуть их в учёбу.',
      'The Cards screen shows every card from every deck. Use it to find cards, organize tags and decks, suspend cards, or return them to study.',
    ),
    steps: [
      step(
        'Откройте «Карточки»',
        'Open Cards',
        'В боковом меню выберите «Карточки». Это общий список, а не отдельная колода.',
        'Choose Cards in the sidebar. This is the full list, not a single deck.',
      ),
      step(
        'Найдите карточку',
        'Find a card',
        'Строка поиска ищет по слову, чтению, переводу и тегам. Фильтры по колоде, типу, статусу и тегам помогают сузить список.',
        'Search looks through the word, reading, meaning, and tags. Filters for deck, type, status, and tags narrow the list further.',
      ),
      step(
        'Настройте порядок',
        'Choose the order',
        'Сортировка доступна по дате, алфавиту, интервалу и числу ошибок. Кнопка «Показать ещё» раскрывает следующие карточки.',
        'Sort by date, alphabet, interval, or number of mistakes. Show more reveals the next batch of cards.',
      ),
      step(
        'Посмотрите карточку',
        'Preview a card',
        'Иконка глаза открывает просмотр: шаблон, чтения, слова с этим кандзи, формы глаголов и прилагательных, статус, интервал, дата создания и теги. Это не редактирование.',
        'The eye icon opens a preview with the template, readings, words with this kanji, forms for verbs and adjectives, status, interval, creation date, and tags. It does not edit the card.',
      ),
      step(
        'Выберите карточки',
        'Select cards',
        'Поставьте галочки у нужных карточек или нажмите «Выбрать все». Внизу появится панель массовых действий.',
        'Check individual cards or click Select all. A bulk action panel appears.',
      ),
      step(
        'Что можно сделать',
        'Use bulk actions',
        'Перенести в колоду, вынести в новую колоду, добавить тег, приостановить или вернуть в учёбу, пометить выученными, сбросить прогресс, сменить шаблон или удалить. Защищённые карточки встроенных колод не меняются.',
        'Move to a deck, move to a new deck, add a tag, suspend or resume, mark as known, reset progress, change the template, or delete. Protected built-in cards cannot be changed.',
      ),
      step(
        'Перетаскивание',
        'Drag and drop',
        'Карточку можно перетащить в любую доступную колоду. Защищённые карточки встроенной каны не перемещаются, не тегируются и не удаляются.',
        'You can drag a card into any available deck. Protected built-in kana cards cannot be moved, tagged, or deleted.',
      ),
      step(
        'Объединение колод',
        'Merge decks',
        'На странице колоды кнопка со слоями объединяет её с другой колодой того же типа. Карточки, прогресс и порядок переезжают, исходная колода исчезает.',
        'On a deck page, the layers button merges it into another deck of the same type. Cards, progress, and order move over, and the source deck disappears.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Изменения сохраняются автоматически. «Сбросить прогресс» не удаляет карточку, а делает её новой. Удалённые карточки и колоды попадают в корзину; срок хранения задаётся в настройках, по умолчанию 10 дней. Выделение сохраняется после массового действия, пока карточки остаются в фильтре.',
        'Changes save automatically. Reset progress does not delete a card; it makes it new again. Deleted cards and decks go to the trash; the retention period is set in Settings and defaults to 10 days. The selection stays after a bulk action while the cards remain in the filter.',
      ),
    },
    target: {
      label: L('Открыть карточки', 'Open Cards'),
      route: { name: 'cards' },
    },
  },
  {
    id: 'kana-card',
    section: 'learning',
    icon: 'kana',
    title: L('Знаки каны и мнемоники', 'Kana signs and mnemonics'),
    description: L(
      'Как учить знаки, менять мнемонику и где создавать слова каной.',
      'How to study signs, edit mnemonics, and where to create kana words.',
    ),
    time: L('2 минуты', '2 min'),
    intro: L(
      'Знаки каны — системная азбука: они уже есть, их нельзя добавлять, удалять или перемещать. Менять можно мнемонику и заметку. Слова, записанные каной, создаются в шаблоне «Слово».',
      'Kana signs are the system alphabet: they already exist and cannot be added, deleted, or moved. You can change the mnemonic and note. Kana words are created with the Word template.',
    ),
    steps: [
      step(
        'Откройте карту каны',
        'Open the kana map',
        'В разделе «Карта каны» видны хирагана и катакана. Цвет ячейки — последняя оценка, просроченный знак красный.',
        'The Kana map shows hiragana and katakana. A cell colour is the last rating; an overdue sign is red.',
      ),
      step(
        'Учите знак',
        'Study a sign',
        'Клик по ячейке запускает подход только с этим знаком. Прогресс сохраняется отдельно для каждого знака.',
        'Clicking a cell starts a session with that sign only. Progress is stored separately for each sign.',
      ),
      step(
        'Измените мнемонику',
        'Edit the mnemonic',
        'Включите «Мнемоники» и нажмите на знак. Можно изменить только мнемонику и заметку; знак, чтение и колода остаются системными.',
        'Turn on Mnemonics and click a sign. Only the mnemonic and note can be changed; the sign, reading, and deck stay system-owned.',
      ),
      step(
        'Слова каной',
        'Kana words',
        'Если нужно учить слово, записанное каной, создайте карточку «Слово»: в поле «Слово или знак» введите кану, позже добавьте «Написание кандзи».',
        'To study a word written in kana, create a Word card: enter kana in the Word or character field and add the Kanji spelling later.',
      ),
    ],
    note: {
      title: L('Совет', 'Tip'),
      text: L(
        'Прогресс системных знаков можно сбросить на странице колоды. Сами знаки не редактируются и не перемещаются.',
        'You can reset progress for system signs on the deck page. The signs themselves cannot be edited or moved.',
      ),
    },
    target: {
      label: L('Открыть карту каны', 'Open the kana map'),
      route: { name: 'kanamap' },
    },
  },
  {
    id: 'kanji-card',
    section: 'learning',
    icon: 'kanji',
    title: L('Заполнение карточки кандзи', 'Filling in a kanji card'),
    description: L(
      'Иероглиф, чтения, слова с этим кандзи и всё, что делает карточку понятной.',
      'The character, readings, words with this kanji, and everything that makes a card clear.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Карточка кандзи хранит сам иероглиф, значение и варианты чтения. Слова с этим кандзи подтягиваются автоматически из карточек «Слово», «Глагол» и «Прилагательное». Встроенные колоды N5 и N4 уже наполнены, но их можно свободно редактировать.',
      'A kanji card stores the character, meaning, and readings. Words with this kanji are pulled automatically from Word, Verb, and Adjective cards. The built-in N5 and N4 decks are filled in, but you can edit them freely.',
    ),
    steps: [
      step(
        'Откройте «Кандзи»',
        'Open Kanji',
        'Открой раздел «Колоды» и вкладку «Кандзи», затем выбери нужную колоду.',
        'Open Decks, choose the Kanji tab, and open the deck you need.',
      ),
      step(
        'Нажмите плюс',
        'Click the plus button',
        'Откроется форма новой карточки. Для редактирования нажмите карандаш у существующей карточки.',
        'The new-card form opens. To edit, click the pencil next to an existing card.',
      ),
      step(
        'Заполните основное',
        'Add the basics',
        'Введите сам иероглиф и его значение. Для встроенных карточек значение уже подставлено и переведено на язык приложения.',
        'Enter the character and its meaning. In built-in cards, the meaning is already provided and follows the app language.',
      ),
      step(
        'Добавьте чтения',
        'Add readings',
        'Кнопка «Добавить» в блоке чтений создаёт строку для каны. Можно добавить несколько вариантов. Кнопка «⋯» открывает дополнительные знаки и переключение хирагана/катакана.',
        'Add in the Readings block creates a row for kana. Add several readings if the kanji has more than one. The ⋯ button opens auxiliary signs and the hiragana/katakana switch.',
      ),
      step(
        'Добавьте слова',
        'Add words',
        'Слова с этим кандзи — это карточки «Слово», «Глагол» и «Прилагательное». Нажмите «Добавить слово», выберите колоду и введите слово, в котором есть этот иероглиф. Карточка появится в списке автоматически.',
        'Words with this kanji are Word, Verb, and Adjective cards. Click Add word, choose a deck, and enter a word that contains the kanji. The card appears in the list automatically.',
      ),
      step(
        'Дополните карточку',
        'Add optional details',
        'Заметку и теги можно заполнить по желанию. Теги используются в фильтрах и наборах.',
        'Note and tags are optional. Tags are used in filters and custom study sets.',
      ),
      step(
        'Сохраните',
        'Save the card',
        '«Сохранить» или «Добавить карточку» сохранит карточку. Ctrl+Enter сохранит и сразу откроет следующую.',
        'Save or Add card stores the card. Ctrl+Enter saves and opens the next one immediately.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Встроенные колоды N5 и N4 можно редактировать. Ваши изменения сохраняются и не перезаписываются при обновлении приложения.',
        'The built-in N5 and N4 decks can be edited. Your changes are preserved and are not overwritten when the app updates.',
      ),
    },
    target: {
      label: L('Открыть колоды', 'Open decks'),
      route: { name: 'decks', tab: 'kanji' },
    },
  },
  {
    id: 'study-modes',
    section: 'learning',
    icon: 'book',
    title: L('Режимы «Чтение», «Письмо» и ввод ответа', 'Reading, Writing, and answer input'),
    description: L(
      'Три способа тренировки: узнавать японский текст, вспоминать его по переводу или вводить чтение с клавиатуры.',
      'Three ways to practice: recognize Japanese text, recall it from the translation, or type the reading.',
    ),
    time: L('2 минуты', '2 min'),
    intro: L(
      'Режим определяет, что показывается на карточке первой и что вы тренируете. «Чтение» и «Письмо» используют один и тот же прогресс SRS; ввод ответа — дополнительный переключатель внутри «Чтения».',
      'The mode decides what appears on the card first and what you practice. Reading and Writing share the same SRS progress; answer input is an extra toggle inside Reading.',
    ),
    steps: [
      step(
        'Найдите переключатель',
        'Find the mode switch',
        'Переключатель «Чтение / Письмо» есть на странице колоды и в списках колод.',
        'The Reading / Writing switch is available on deck pages and in deck lists.',
      ),
      step(
        'Режим «Чтение»',
        'Reading mode',
        'Сначала показывается японская сторона. Вспомните чтение и значение, переверните карточку и проверьте себя. Кнопка динамика озвучит слово.',
        'The Japanese side appears first. Recall the reading and meaning, flip the card, and check yourself. The speaker button plays the word.',
      ),
      step(
        'Ввод ответа',
        'Answer input',
        'В сессии «Чтения» нажмите иконку клавиатуры в шапке. Введите чтение ромадзи, каной или кириллицей и нажмите Enter: приложение проверит ответ и покажет значение. Оценку можно изменить вручную.',
        'In a Reading session, press the keyboard icon in the header. Type the reading in romaji, kana, or Cyrillic and press Enter: the app checks it and shows the meaning. You can change the rating manually.',
      ),
      step(
        'Режим «Письмо»',
        'Writing mode',
        'Показывается значение или чтение. Напишите японский вариант в тетради, затем переверните карточку и сравните.',
        'The meaning or reading appears. Write the Japanese in a notebook, then flip the card and compare.',
      ),
      step(
        'Сложность письма',
        'Writing difficulty',
        'В настройках выберите «Обычный» или «Сложный». В сложном режиме транскрипция скрыта до переворота карточки.',
        'Choose Normal or Hard in Settings. In Hard mode, the transcription is hidden until you flip the card.',
      ),
      step(
        'Настройка для колоды',
        'Per-deck setting',
        'Режим можно задать глобально или отдельно для конкретной колоды. Настройка колоды имеет приоритет.',
        'Set the mode globally or per deck. Deck settings take priority.',
      ),
    ],
    note: {
      title: L('Совет', 'Tip'),
      text: L(
        '«Письмо» — это тренировка на бумаге. Приложение не распознаёт почерк, но показывает правильный ответ и сохраняет оценку в SRS.',
        'Writing mode is notebook practice. The app does not recognize handwriting, but it shows the correct answer and records your rating in SRS.',
      ),
    },
    target: {
      label: L('Открыть колоды', 'Open decks'),
      route: { name: 'decks' },
    },
  },
  {
    id: 'backup',
    section: 'system',
    icon: 'database',
    title: L('Импорт и экспорт данных', 'Importing and exporting data'),
    description: L(
      'Резервная копия, перенос данных и безопасный сброс прогресса.',
      'Backups, moving data, and safely resetting progress.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Резервная копия — это один JSON-файл. В нём сохраняются колоды, карточки, наборы, настройки, прогресс SRS и история. Импорт заменяет текущие данные целиком, а не объединяет их.',
      'A backup is a single JSON file containing decks, cards, study sets, settings, SRS progress, and history. Import replaces your current data completely; it does not merge it.',
    ),
    steps: [
      step(
        'Откройте «Данные»',
        'Open Data',
        'В боковом меню выберите «Данные», затем вкладку «Резервная копия».',
        'Choose Data in the sidebar, then open the Backup tab.',
      ),
      step(
        'Экспортируйте копию',
        'Export a backup',
        'Нажмите «Экспорт». В установленном приложении откроется проводник, в браузере файл «kotoba-backup.json» скачается.',
        'Click Export. In the installed app a save dialog opens; in the browser, “kotoba-backup.json” is downloaded.',
      ),
      step(
        'Импортируйте копию',
        'Import a backup',
        'Нажмите «Импорт» и выберите JSON. Приложение покажет количество колод и карточек — проверьте его перед подтверждением.',
        'Click Import and choose a JSON file. The app shows the number of decks and cards; check it before confirming.',
      ),
      step(
        'Что происходит с данными',
        'What import does',
        'После подтверждения текущие колоды, карточки, наборы и прогресс заменяются данными из файла. Перед импортом сделайте экспорт текущего состояния.',
        'After confirmation, the current decks, cards, sets, and progress are replaced by the file contents. Export your current state before importing.',
      ),
      step(
        'Папка с данными',
        'Data folder',
        'В установленном приложении кнопка «Папка с данными» открывает файлы контента, настроек, прогресса и истории.',
        'In the installed app, the Data folder button opens the content, settings, progress, and history files.',
      ),
      step(
        'Сброс прогресса',
        'Reset progress',
        'Отдельная кнопка сбрасывает SRS и статистику, но оставляет колоды, карточки и наборы. Это удобно, чтобы начать курс заново.',
        'A separate button resets SRS and statistics while keeping decks, cards, and sets. Use it to start the course over.',
      ),
      step(
        'Корзина',
        'Trash',
        'Удалённые карточки и колоды попадают во вкладку «Корзина». Их можно восстановить с прогрессом, пока не истёк срок хранения из настроек — по умолчанию 10 дней.',
        'Deleted cards and decks go to the Trash tab. You can restore them with their progress until the retention period from Settings expires — 10 days by default.',
      ),
    ],
    note: {
      title: L('Совет', 'Tip'),
      text: L(
        'Храните резервную копию вне папки приложения и делайте её перед экспериментами с импортом, сбросом или обновлением.',
        'Keep a backup outside the app folder and make one before experimenting with import, reset, or updates.',
      ),
    },
    target: {
      label: L('Открыть данные', 'Open Data'),
      route: { name: 'data' },
    },
  },
  {
    id: 'csv-import',
    section: 'system',
    icon: 'upload',
    title: L('Загрузка данных из CSV', 'Importing data from CSV'),
    description: L(
      'Как быстро добавить много карточек из таблицы CSV или TSV.',
      'How to add many cards quickly from a CSV or TSV spreadsheet.',
    ),
    time: L('4 минуты', '4 min'),
    intro: L(
      'Импорт CSV/TSV добавляет карточки в выбранную или новую колоду. Он не заменяет существующие данные и не переносит прогресс: импортированные карточки начинают изучение с нуля.',
      'CSV/TSV import adds cards to a selected or new deck. It does not replace existing data and does not import progress: imported cards start as new.',
    ),
    steps: [
      step(
        'Откройте «Данные»',
        'Open Data',
        'Выберите вкладку «Слова» или «Кандзи». Вкладка задаёт шаблон по умолчанию; другой шаблон можно выбрать после загрузки файла.',
        'Choose the Words or Kanji tab. The tab sets the default template; you can choose another template after uploading the file.',
      ),
      step(
        'Выберите файл',
        'Choose a file',
        'Поддерживаются только «.csv» и «.tsv». Если первая строка — названия столбцов, включите «Первая строка — заголовок». Можно выбрать сразу несколько файлов или вставить таблицу из буфера.',
        'Only “.csv” and “.tsv” files are supported. If the first row contains column names, enable “First row contains headers”. You can choose several files at once or paste a table from the clipboard.',
      ),
      step(
        'Проверьте разделитель',
        'Check the delimiter',
        'Обычно разделитель определяется автоматически. Если нет — выберите запятую, точку с запятой или табуляцию.',
        'The delimiter is usually detected automatically. If not, choose comma, semicolon, or tab.',
      ),
      step(
        'Выберите колоду',
        'Choose a deck',
        'Можно создать новую колоду или выбрать существующую. Встроенные каны недоступны для импорта; встроенные кандзи N5/N4 доступны.',
        'Create a new deck or choose an existing one. Built-in kana decks are unavailable; built-in N5/N4 kanji decks are available.',
      ),
      step(
        'Сопоставьте столбцы',
        'Map the columns',
        'Колонки с понятными заголовками сопоставляются автоматически; проверьте их и поправьте при необходимости. Для файла без заголовков примените подсказку по порядку или выберите столбцы вручную. Автозаполненные чтения и формы отмечены в предпросмотре. В предпросмотре можно фильтровать строки, искать по ним, листать список и видеть причины пропуска, предупреждения и итоговый план импорта.',
        'Columns with recognizable headers are matched automatically; check them and fix if needed. For a file without headers, apply the order suggestion or choose columns manually. Auto-filled readings and forms are marked in the preview. In the preview you can filter and search rows, page through the list, and see skip reasons, warnings, and the final import plan.',
      ),
      step(
        'Импортируйте',
        'Import',
        'Нажмите «Продолжить». В сообщении об успехе можно отменить импорт, если что-то пошло не так. В настольной версии перед импортом создаётся страховочная копия.',
        'Click Continue. In the success message you can undo the import if something went wrong. In the desktop app a safety copy is created before the import.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Используйте UTF-8 и одну карточку на строку. Повторный импорт того же файла создаст дубликаты, поэтому проверяйте список перед загрузкой.',
        'Use UTF-8 and one card per row. Importing the same file twice creates duplicates, so check the list before uploading.',
      ),
    },
    target: {
      label: L('Открыть данные', 'Open Data'),
      route: { name: 'data' },
    },
  },
  {
    id: 'system-setup',
    section: 'system',
    icon: 'sliders',
    title: L('Настройка системы', 'System setup'),
    description: L(
      'Язык, тема, темп, цели, транскрипция и другие настройки приложения.',
      'Language, theme, pace, goals, transcription, and other app settings.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Настройки применяются сразу и сохраняются автоматически. Глобальные параметры находятся в разделе «Настройки», а лимиты и режим конкретной колоды — на её странице.',
      'Settings apply immediately and save automatically. Global options are in Settings; per-deck limits and modes are on the deck page.',
    ),
    steps: [
      step(
        'Откройте «Настройки»',
        'Open Settings',
        'В боковом меню выберите «Настройки». Сверху страницы три вкладки: «Приложение», «Обучение» и «Карточки». Отдельной кнопки «Сохранить» нет: изменения применяются сразу.',
        'Choose Settings in the sidebar. The page has three tabs: App, Study, and Cards. There is no Save button; changes apply immediately.',
      ),
      step(
        'Язык и тема',
        'Language and theme',
        'Выберите язык интерфейса и тему: светлую, тёмную или системную. Язык влияет и на встроенные значения кандзи.',
        'Choose the interface language and a light, dark, or system theme. The language also affects built-in kanji meanings.',
      ),
      step(
        'Темп обучения',
        'Study pace',
        '«Новых карточек в день» задаёт размер ежедневной порции. 5–10 — комфортный старт; значение можно менять в любой момент.',
        'New cards per day sets the daily batch size. 5–10 is a comfortable start, and you can change it at any time.',
      ),
      step(
        'Интервалы повторений',
        'Review intervals',
        'В блоке «Интервалы повторений» выберите пресет или настройте шаги вручную. Меняются первые интервалы для новых карточек, максимальный интервал и рост повторений. Рост, «Трудно» и «Легко» задаются понятными категориями, а не формулами. Уже запланированные повторения не пересчитываются.',
        'In Review intervals, choose a preset or adjust the steps manually. You can change the first intervals for new cards, the maximum interval, and review growth. Growth, Hard, and Easy use plain categories rather than formulas. Already scheduled reviews are not recalculated.',
      ),
      step(
        'Цели',
        'Goals',
        'Дневная цель считается по повторениям или минутам. Долгосрочные цели показывают прогресс по карточкам и серии дней.',
        'The daily goal can be based on reviews or minutes. Long-term goals track card progress and streak.',
      ),
      step(
        'Транскрипция и письмо',
        'Transcription and writing',
        'Выберите ромадзи или кириллицу для новых карточек. Сложность письма управляет тем, когда показывать подсказку в режиме «Письмо».',
        'Choose romaji or Cyrillic for new cards. Writing difficulty controls when hints appear in Writing mode.',
      ),
      step(
        'Формы на карточке',
        'Forms on the card',
        'Два переключателя скрывают формы глаголов и прилагательных на обороте карточки в изучении. Редактор, просмотр и сами данные карточки не меняются.',
        'Two switches hide verb and adjective forms on the back of a card during study. The editor, preview, and the card data stay unchanged.',
      ),
      step(
        'Горячие клавиши',
        'Shortcuts',
        'Список горячих клавиш находится внизу страницы настроек.',
        'The shortcut list is at the bottom of Settings.',
      ),
      step(
        'Данные и озвучка',
        'Data and speech',
        'Резервные копии находятся в разделе «Данные». Если голос не звучит, откройте инструкцию «Как включить озвучку» в помощи.',
        'Backups are in Data. If speech is silent, open the “How to enable speech” guide in Help.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Настройки колоды — лимиты, порядок карточек и режим — находятся на странице колоды и имеют приоритет над глобальными.',
        'Deck settings — limits, card order, and mode — are on the deck page and take priority over global settings.',
      ),
    },
    target: {
      label: L('Открыть настройки', 'Open Settings'),
      route: { name: 'settings' },
    },
  },
  {
    id: 'card-templates',
    section: 'learning',
    icon: 'layers',
    title: L('Шаблоны карточек', 'Card templates'),
    description: L(
      'Чем отличаются кандзи, слово, глагол и прилагательное.',
      'How kanji, word, verb, and adjective cards differ.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Шаблон задаёт поля карточки и то, что видно на обороте. Новая карточка берёт шаблон колоды, но у отдельной карточки шаблон можно сменить.',
      'A template defines the card fields and what appears on the back. A new card inherits the deck template, but any card can use a different one.',
    ),
    steps: [
      step(
        'Выберите шаблон',
        'Choose a template',
        'В форме карточки есть поле «Шаблон карточки». При создании колоды задаётся шаблон по умолчанию, и новые карточки наследуют его.',
        'The card form has a Card template field. The deck form sets the default template, and new cards inherit it.',
      ),
      step(
        'Что даёт шаблон',
        'What a template changes',
        'Кандзи — иероглиф, чтения и слова с этим кандзи; слово — кана и необязательное написание кандзи, чтение и перевод; глагол и прилагательное добавляют блок форм. У слова, глагола и прилагательного справа показываются карточки кандзи, которые встречаются в слове; отсутствующие можно создать оттуда же.',
        'Kanji has the character, readings, and words with it; word has kana and optional kanji spelling, reading, and meaning; verb and adjective add the forms panel. Word, verb, and adjective cards show the kanji cards found in the word on the right; missing ones can be created there.',
      ),
      step(
        'Смените у карточки',
        'Change it per card',
        'Откройте карточку на редактирование и выберите другой шаблон. Поля перестроятся, существующие данные не удалятся, но скрытые поля станут недоступны.',
        'Edit a card and choose another template. The fields change, existing data is not deleted, but fields hidden by the template cannot be edited.',
      ),
      step(
        'Смените массово',
        'Change many at once',
        'На экране «Карточки» выделите карточки и выберите «Шаблон…» в панели действий. Прогресс SRS при этом не меняется.',
        'On the Cards screen, select cards and choose Template… in the action panel. SRS progress does not change.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Шаблон — это только поля и показ. Он не сбрасывает прогресс и не создаёт копии карточек.',
        'A template only changes fields and display. It does not reset progress or duplicate cards.',
      ),
    },
    target: {
      label: L('Открыть карточки', 'Open Cards'),
      route: { name: 'cards' },
    },
  },
  {
    id: 'forms',
    section: 'learning',
    icon: 'book',
    title: L('Формы глаголов и прилагательных', 'Verb and adjective forms'),
    description: L(
      'Как генерируются формы, как их исправить и где они видны.',
      'How forms are generated, how to fix them, and where they appear.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Для шаблонов «Глагол» и «Прилагательное» Котоба строит основные формы от словарной формы. В карточке хранятся только ваши правки.',
      'For the Verb and Adjective templates, Kotoba builds the main forms from the dictionary form. The card stores only your edits.',
    ),
    steps: [
      step(
        'Создайте карточку',
        'Create the card',
        'Выберите шаблон «Глагол» или «Прилагательное», введите словарную форму и чтение. Справа появится колонка форм.',
        'Choose the Verb or Adjective template, enter the dictionary form and reading. The forms panel appears on the right.',
      ),
      step(
        'Проверьте часть речи',
        'Check the part of speech',
        'Котоба сверяет слово с полным словарём JMdict. Если слово не подходит к шаблону, формы не строятся, а справа появляется предложение сменить шаблон. Если словарь допускает несколько частей речи, шаблон выбирается вручную.',
        'Kotoba checks the word against the full JMdict dictionary. If the word does not fit the template, forms are not built and a suggestion to switch templates appears on the right. If the dictionary allows several parts of speech, you choose the template yourself.',
      ),
      step(
        'Добавьте кандзи к кане',
        'Add kanji to kana',
        'Если слово записано каной, впишите кандзи в поле «Написание кандзи». Это одна карточка: перевод, теги и прогресс не дублируются.',
        'If the word is written in kana, enter the kanji in the Kanji spelling field. It stays one card: meaning, tags, and progress are not duplicated.',
      ),
      step(
        'Выберите письменность',
        'Choose the script',
        'В «Настройки → Обучение → Письменность в изучении» выберите кану, кандзи или обе формы. Формы на обороте будут в выбранной письменности.',
        'In Settings → Learning → Script in study, choose kana, kanji, or both. Forms on the back use the selected script.',
      ),
      step(
        'Проверьте класс или тип',
        'Check the class or type',
        'Котоба определяет класс глагола или тип прилагательного автоматически. Если ошибся, исправьте селектор — формы пересчитаются.',
        'Kotoba detects the verb class or adjective type automatically. If it is wrong, change the selector and the forms are recalculated.',
      ),
      step(
        'Исправьте формы',
        'Edit the forms',
        'Любую форму можно изменить вручную. «Сбросить правки» вернёт сгенерированные значения. При смене слова, чтения или класса правки сбрасываются.',
        'Any form can be edited by hand. Reset edits restores the generated values. Changing the word, reading, or class clears manual edits.',
      ),
      step(
        'Где видны формы',
        'Where the forms appear',
        'В предпросмотре видны все формы, на обороте карточки в изучении — восемь ключевых. В «Настройки → Формы на карточке» их можно скрыть.',
        'The preview shows all forms; the study card back shows eight key forms. You can hide them in Settings → Forms on the card.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Класс и тип можно исправить в любой момент. Сгенерированные формы — подсказка, а не истина: сомнительные лучше проверить.',
        'The class and type can be corrected at any time. Generated forms are a hint, not the truth: check doubtful ones.',
      ),
    },
    target: {
      label: L('Открыть карточки', 'Open Cards'),
      route: { name: 'cards' },
    },
  },
  {
    id: 'study-screen',
    section: 'learning',
    icon: 'book',
    title: L('Экран изучения и оценки', 'Study screen and ratings'),
    description: L(
      'Как переворачивать карточку, что делают четыре кнопки и когда сессия заканчивается.',
      'How to flip a card, what the four ratings do, and when a session ends.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Сессия показывает карточки по очереди. После ответа вы ставите оценку, и SRS выбирает следующий интервал. Просмотр без оценки прогресс не меняет.',
      'A session shows cards one by one. After answering, you rate the card and SRS chooses the next interval. Looking without a rating does not change progress.',
    ),
    steps: [
      step(
        'Переверните карточку',
        'Flip the card',
        'Нажмите на карточку или пробел. Появится ответ: чтение, перевод и, для глаголов и прилагательных, формы.',
        'Click the card or press Space. The answer appears: reading, meaning, and forms for verbs and adjectives.',
      ),
      step(
        'Поставьте оценку',
        'Choose a rating',
        '«Снова» — не вспомнил, карточка вернётся быстро. «Трудно», «Хорошо» и «Легко» дают всё больший интервал. Точное время показано под каждой кнопкой; интервалы можно изменить в настройках.',
        'Again means you did not remember and the card comes back soon. Hard, Good, and Easy give progressively longer intervals. The exact time is shown under each button; you can change intervals in Settings.',
      ),
      step(
        'Если нажали «Снова»',
        'If you press Again',
        'Карточка вернётся позже в этом же подходе. Если она была последней, сессия сразу завершится, а не зациклится.',
        'The card returns later in the same session. If it was the last card, the session ends immediately instead of looping.',
      ),
      step(
        'Закройте сессию',
        'Close the session',
        'Крестик или Esc завершает сессию. Карточки без оценки сохраняют прежний статус; последнюю оценку можно отменить.',
        'The close button or Esc ends the session. Cards without a rating keep their status, and the last rating can be undone.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Оценка — единственное, что меняет SRS. Переворот, просмотр и закрытие сессии прогресс не трогают.',
        'A rating is the only thing that changes SRS. Flipping, viewing, and closing a session do not touch progress.',
      ),
    },
    target: {
      label: L('Открыть колоды', 'Open decks'),
      route: { name: 'decks' },
    },
  },
  {
    id: 'kana-map',
    section: 'learning',
    icon: 'grid',
    title: L('Карта каны', 'Kana map'),
    description: L(
      'Цвета знаков, статусы и тренировка одной каны.',
      'Character colours, statuses, and one-kana practice.',
    ),
    time: L('2 минуты', '2 min'),
    intro: L(
      'Карта показывает хирагану и катакану. Цвет ячейки — последняя оценка, а просроченная карточка всегда красная.',
      'The map shows hiragana and katakana. A cell colour is the last rating, and an overdue card is always red.',
    ),
    steps: [
      step(
        'Откройте карту',
        'Open the map',
        'В боковом меню выберите «Карта каны». Сверху видно, сколько знаков выучено, ждёт повторения и осталось новыми.',
        'Choose Kana map in the sidebar. The top shows how many characters are learned, due, and still new.',
      ),
      step(
        'Что означают цвета',
        'What the colours mean',
        'Белый — новый знак. Красный — «Снова», «Трудно» или просрочка. Синий — «Хорошо». Зелёный — «Легко».',
        'White is a new character. Red is Again, Hard, or overdue. Blue is Good. Green is Easy.',
      ),
      step(
        'Потренируйте знак',
        'Practise a character',
        'Клик по ячейке открывает сессию из одной карточки. Переверните её и поставьте оценку. Если закрыть крестиком без оценки, статус не изменится.',
        'Click a cell to open a one-card session. Flip it and rate it. If you close it without a rating, the status stays the same.',
      ),
      step(
        'Мнемоники и порядок',
        'Mnemonics and order',
        'Кнопка «Мнемоники» позволяет менять мнемонику и заметку знака. В настройках системной колоды выберите порядок «по таблице» или «случайно».',
        'The Mnemonics button lets you edit a sign’s mnemonic and note. In the system deck settings, choose table order or random order.',
      ),
      step(
        '«Снова» на одной карточке',
        'Again on a single card',
        'Оценка применится, сессия завершится, и карточка станет красной. Дубликата и бесконечного повтора не будет.',
        'The rating is applied, the session ends, and the card turns red. There is no duplicate or endless repeat.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Цвет отражает последнюю оценку, а не «выучено навсегда». При следующем повторении он изменится.',
        'The colour reflects the last rating, not permanent mastery. It changes on the next review.',
      ),
    },
    target: {
      label: L('Открыть карту каны', 'Open the kana map'),
      route: { name: 'kanamap' },
    },
  },
  {
    id: 'stats',
    section: 'learning',
    icon: 'chart',
    title: L('Статистика', 'Statistics'),
    description: L(
      'Цели, серия, активность и прогресс по колодам.',
      'Goals, streak, activity, and progress by deck.',
    ),
    time: L('3 минуты', '3 min'),
    intro: L(
      'Статистика считается по локальной истории и обновляется после каждой сессии.',
      'Statistics are calculated from local history and update after every session.',
    ),
    steps: [
      step(
        'Откройте статистику',
        'Open Statistics',
        'В боковом меню выберите «Статистика».',
        'Choose Statistics in the sidebar.',
      ),
      step(
        'Цель и серия',
        'Goal and streak',
        'Дневная цель, неделя и серия дней показывают, насколько ровно идёт учёба.',
        'The daily goal, week, and streak show how consistently you study.',
      ),
      step(
        'Активность',
        'Activity',
        'Тепловая карта показывает дни занятий, а рекорды и недельная сводка — лучшие результаты и итоги недели.',
        'The heatmap shows study days, while records and the weekly recap show your best results and the week summary.',
      ),
      step(
        'Память и нагрузка',
        'Memory and load',
        'Сила памяти показывает распределение карточек, а прогноз — сколько повторений ждёт в ближайшие дни.',
        'Memory strength shows the card distribution, and the forecast shows how many reviews are coming in the next days.',
      ),
      step(
        'По колодам',
        'By deck',
        'Внизу видно прогресс по каждой колоде, а рядом — общее число повторений, время и точность.',
        'The bottom shows progress for each deck, next to total reviews, time, and accuracy.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Сброс прогресса в «Данных» стирает SRS и статистику. Обычная учёба обновляет её автоматически.',
        'Resetting progress in Data clears SRS and statistics. Regular study updates them automatically.',
      ),
    },
    target: {
      label: L('Открыть статистику', 'Open Statistics'),
      route: { name: 'stats' },
    },
  },
  {
    id: 'library',
    section: 'learning',
    icon: 'text',
    title: L('Библиотека текстов', 'Text library'),
    description: L(
      'Свои тексты, переводы, пометки и карточки из слов.',
      'Your texts, translations, marks, and cards from words.',
    ),
    time: L('4 минуты', '4 min'),
    intro: L(
      'Библиотека хранит тексты и истории. Текст можно читать с переводом, размечать в нём слова и создавать карточки.',
      'The library stores texts and stories. You can read with translation, mark words, and create cards.',
    ),
    steps: [
      step(
        'Добавьте текст',
        'Add a text',
        'В боковом меню выберите «Библиотека» и нажмите «Новый текст». Введите название и сам текст.',
        'Choose Library in the sidebar and click New text. Enter a title and the text.',
      ),
      step(
        'Читайте',
        'Read',
        'Откройте текст: предложения, перевод и пометки показываются рядом. Режим отображения переключается на месте.',
        'Open a text: sentences, translation, and marks appear alongside. The display mode switches in place.',
      ),
      step(
        'Создайте карточку',
        'Create a card',
        'Выделите слово или фразу, откройте меню действий и создайте карточку. Шаблон можно выбрать сразу.',
        'Select a word or phrase, open the action menu, and create a card. You can choose the template right there.',
      ),
      step(
        'Истории и фильтры',
        'Stories and filters',
        'Тексты можно объединять в истории и фильтровать по ним. Удалённый текст попадёт в корзину.',
        'Texts can be grouped into stories and filtered by them. A deleted text goes to the trash.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Тексты и карточки хранятся локально. Карточка из текста живёт в своей колоде, а текст остаётся в библиотеке.',
        'Texts and cards are stored locally. A card from a text lives in its deck, while the text stays in the library.',
      ),
    },
    target: {
      label: L('Открыть библиотеку', 'Open Library'),
      route: { name: 'texts' },
    },
  },
  {
    id: 'problems',
    section: 'learning',
    icon: 'alert',
    title: L('Проблемные карточки', 'Problem cards'),
    description: L(
      'Карточки с ошибками и автопауза.',
      'Cards with mistakes and auto-pause.',
    ),
    time: L('2 минуты', '2 min'),
    intro: L(
      'Экран собирает карточки, где недавно были ошибки, и показывает число падений.',
      'This screen collects cards with recent mistakes and shows the number of lapses.',
    ),
    steps: [
      step(
        'Откройте «Проблемные»',
        'Open Problems',
        'В боковом меню выберите «Проблемные». Это не отдельная колода, а фильтр по истории ошибок.',
        'Choose Problems in the sidebar. It is a filter over mistake history, not a separate deck.',
      ),
      step(
        'Посмотрите список',
        'Read the list',
        'У каждой карточки видно слово, колоду, дату последней ошибки и число падений. Приостановленные помечены отдельно.',
        'Each card shows the word, deck, last mistake date, and number of lapses. Paused cards are marked separately.',
      ),
      step(
        'Потренируйте',
        'Practise',
        'Кнопка «Учить» запускает сессию только по проблемным карточкам. После успешных ответов они постепенно уходят из списка.',
        'The Study button starts a session with problem cards only. After successful reviews they gradually leave the list.',
      ),
      step(
        'Автопауза',
        'Auto-pause',
        'Настройте порог ошибок: после него карточка приостанавливается и перестаёт появляться в сессиях. Автопаузу можно выключить.',
        'Set the mistake threshold: after it the card is suspended and stops appearing in sessions. Auto-pause can be turned off.',
      ),
    ],
    note: {
      title: L('Полезно знать', 'Good to know'),
      text: L(
        'Проблемные карточки остаются в своих колодах. Экран только собирает их по истории ошибок.',
        'Problem cards stay in their decks. The screen only gathers them by mistake history.',
      ),
    },
    target: {
      label: L('Открыть проблемные', 'Open Problems'),
      route: { name: 'problems' },
    },
  },
]

export function findHelpGuide(id: string): HelpGuide | undefined {
  return HELP_GUIDES.find((guide) => guide.id === id)
}
