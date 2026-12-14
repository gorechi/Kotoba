import { describe, expect, it } from 'vitest'
import { makeCard } from '../test/factories'
import {
  answerMaxLength,
  answerPromptSurface,
  buildAnswerTargets,
  checkAnswer,
  diffAnswerText,
  displayAnswerText,
  transcriptionAnswerText,
} from './answer-check'

function check(input: string, card = makeCard()) {
  return checkAnswer(buildAnswerTargets(card), input)
}

describe('buildAnswerTargets', () => {
  it('для кана-карточки берёт чтение из reading', () => {
    const card = makeCard({
      template: 'kana',
      front: 'あ',
      reading: 'a',
      meaning: '',
      kanaForm: undefined,
    })
    const targets = buildAnswerTargets(card)
    expect(targets.length).toBeGreaterThan(0)
    expect(targets[0].display).toBe('あ')
  })

  it('для кана-карточки без reading эталона нет', () => {
    const card = makeCard({
      template: 'kana',
      front: 'あ',
      reading: '',
      meaning: '',
      kanaForm: undefined,
    })
    expect(buildAnswerTargets(card)).toEqual([])
  })

  it('не предлагает ввод, если ответ совпадает с вопросом', () => {
    const kana = makeCard({
      template: 'kana',
      front: 'あ',
      reading: 'あ',
      meaning: '',
    })
    expect(buildAnswerTargets(kana)).toEqual([])

    const word = makeCard({
      template: 'word',
      front: 'たべる',
      kanaForm: 'たべる',
      reading: '',
      meaning: 'есть',
    })
    expect(buildAnswerTargets(word)).toEqual([])
  })

  it('для кандзи собирает все чтения', () => {
    const card = makeCard({
      template: 'kanji',
      front: '食',
      reading: '',
      meaning: '',
      readings: [
        { id: 'r1', kana: 'しょく', transcription: 'shoku', type: 'on' },
        { id: 'r2', kana: 'たべる', transcription: 'taberu', type: 'kun' },
      ],
    })
    const targets = buildAnswerTargets(card)
    expect(targets.map((target) => target.display)).toEqual(
      expect.arrayContaining(['しょく', 'たべる']),
    )
  })

  it('для слова собирает kanaForm, readings, reading и кандзи-форму', () => {
    const card = makeCard({
      template: 'word',
      front: '食べる',
      kanaForm: 'たべる',
      reading: 'taberu',
      meaning: 'есть',
      readings: [],
    })
    const targets = buildAnswerTargets(card)
    expect(targets.some((target) => target.display === 'たべる')).toBe(true)
    expect(targets.some((target) => target.display === '食べる')).toBe(true)
  })
})

describe('answerPromptSurface', () => {
  it('предпочитает кандзи-форму и не показывает кану-подсказку', () => {
    const card = makeCard({
      template: 'word',
      front: 'たべる',
      kanaForm: 'たべる',
      kanjiForm: '食べる',
      reading: 'taberu',
    })
    expect(answerPromptSurface(card)).toBe('食べる')
  })
})

describe('checkAnswer', () => {
  const word = makeCard({
    template: 'word',
    front: '食べる',
    kanaForm: 'たべる',
    reading: 'taberu',
    meaning: 'есть',
  })

  it('принимает кану, ромадзи и кириллицу', () => {
    expect(check('たべる', word)).toBe('correct')
    expect(check('taberu', word)).toBe('correct')
    expect(check('табэру', word)).toBe('correct')
  })

  it('принимает кана-карточку в трёх системах', () => {
    const card = makeCard({
      template: 'kana',
      front: 'あ',
      reading: 'a',
      meaning: '',
    })
    expect(check('a', card)).toBe('correct')
    expect(check('あ', card)).toBe('correct')
    expect(check('а', card)).toBe('correct')
  })

  it('принимает варианты ромадзи, регистр, ширину и пунктуацию', () => {
    expect(check('TABERU', word)).toBe('correct')
    expect(check('ｔａｂｅｒｕ', word)).toBe('correct')
    expect(check('たべる。', word)).toBe('correct')
    expect(check('た、べる', word)).toBe('correct')
    expect(check('  табэру! ', word)).toBe('correct')
  })

  it('считает хирагану и катакану эквивалентными', () => {
    const card = makeCard({
      template: 'word',
      front: 'タベル',
      kanaForm: 'タベル',
      reading: 'taberu',
    })
    expect(check('たべる', card)).toBe('correct')
    expect(check('タベル', card)).toBe('correct')
  })

  it('поддерживает систему Кунрэй и правила n/nn', () => {
    const shi = makeCard({
      template: 'word',
      front: 'し',
      kanaForm: 'し',
      reading: 'shi',
      meaning: '',
    })
    expect(check('shi', shi)).toBe('correct')
    expect(check('si', shi)).toBe('correct')

    const kanna = makeCard({
      template: 'word',
      front: 'かんな',
      kanaForm: 'かんな',
      reading: 'kanna',
      meaning: '',
    })
    expect(check('kanna', kanna)).toBe('correct')
    expect(check("kan'na", kanna)).toBe('correct')
  })

  it('принимает макроны', () => {
    const coffee = makeCard({
      template: 'word',
      front: 'コーヒー',
      kanaForm: 'コーヒー',
      reading: 'koohii',
      meaning: '',
    })
    expect(check('kōhī', coffee)).toBe('correct')
    expect(check('koohii', coffee)).toBe('correct')
  })

  it('принимает варианты долгих гласных', () => {
    const coffee = makeCard({
      template: 'word',
      front: 'コーヒー',
      kanaForm: 'コーヒー',
      reading: 'koohii',
      meaning: '',
    })
    expect(check('コーヒー', coffee)).toBe('correct')
    expect(check('こーひー', coffee)).toBe('correct')
    expect(check('コーヒ', coffee)).toBe('correct')
    expect(check('こうひい', coffee)).toBe('correct')
    expect(check('こおひい', coffee)).toBe('correct')

    const ou = makeCard({
      template: 'word',
      front: '王',
      kanaForm: 'おう',
      reading: 'ou',
      meaning: '',
    })
    expect(check('おう', ou)).toBe('correct')
    expect(check('おお', ou)).toBe('correct')
    expect(check('oo', ou)).toBe('correct')
    expect(check('ou', ou)).toBe('correct')
  })

  it('различает малые кана и сокуон', () => {
    const card = makeCard({
      template: 'word',
      front: 'きゃく',
      kanaForm: 'きゃく',
      reading: 'kyaku',
      meaning: '',
    })
    expect(check('きやく', card)).not.toBe('correct')
    expect(check('きゃく', card)).toBe('correct')
  })

  it('показывает «почти верно» при одной опечатке, но не засчитывает', () => {
    expect(check('たべり', word)).toBe('almost')
    expect(check('たべ', word)).toBe('almost')
    expect(check('taberi', word)).toBe('almost')
    expect(check('とべり', word)).toBe('wrong')
  })

  it('не считает «почти верно» неверный одиночный знак', () => {
    const kana = makeCard({
      template: 'kana',
      front: 'さ',
      reading: 'sa',
      meaning: '',
    })
    expect(check('chi', kana)).toBe('wrong')
  })

  it('принимает любое чтение кандзи', () => {
    const card = makeCard({
      template: 'kanji',
      front: '食',
      reading: '',
      meaning: '',
      readings: [
        { id: 'r1', kana: 'しょく', transcription: 'shoku', type: 'on' },
        { id: 'r2', kana: 'たべる', transcription: 'taberu', type: 'kun' },
        { id: 'r3', kana: 'くい', transcription: 'kui', type: 'nanori' },
      ],
    })
    expect(check('shoku', card)).toBe('correct')
    expect(check('たべる', card)).toBe('correct')
    expect(check('куи', card)).toBe('correct')
  })

  it('принимает точное совпадение с кандзи-формой слова', () => {
    expect(check('食べる', word)).toBe('correct')
  })

  it('возвращает wrong для пустого ответа', () => {
    expect(check('', word)).toBe('wrong')
    expect(check('   ', word)).toBe('wrong')
  })
})

describe('display and diff', () => {
  it('показывает введённый текст в кане', () => {
    expect(displayAnswerText('taberu')).toBe('たべる')
    expect(displayAnswerText('табэру')).toBe('たべる')
  })

  it('приводит ответ к письменности транскрипции', () => {
    expect(transcriptionAnswerText('taberi', 'taberu')).toBe('taberi')
    expect(transcriptionAnswerText('たべり', 'taberu')).toBe('taberi')
  })

  it('подсвечивает расходящийся символ', () => {
    const diff = diffAnswerText('たべり', 'たべる')
    expect(diff.entered.map((part) => part.text).join('')).toBe('たべり')
    expect(diff.expected.map((part) => part.text).join('')).toBe('たべる')
    expect(diff.entered.find((part) => part.mismatch)?.text).toBe('り')
    expect(diff.expected.find((part) => part.mismatch)?.text).toBe('る')
  })
})

describe('answerMaxLength', () => {
  it('добавляет запас к длине эталона', () => {
    const card = makeCard({
      template: 'kana',
      front: 'あ',
      reading: 'a',
      meaning: '',
    })
    expect(answerMaxLength(buildAnswerTargets(card))).toBe(21)
  })
})
