import type { Card, Deck } from '../types'
import { freshSrs } from '../lib/srs'
import { N5_KANJI_DECK_ID, N5_KANJI_PACK_ID } from './kanji-ids'

export { N5_KANJI_DECK_ID, N5_KANJI_PACK_ID }

interface N5KanjiEntry {
  kanji: string
  /** [кана, ромадзи] */
  readings: [string, string][]
}

const N5_KANJI: N5KanjiEntry[] = [
  {
    kanji: '日',
    readings: [['にち', 'nichi'], ['ひ', 'hi']],
  },
  {
    kanji: '一',
    readings: [['いち', 'ichi'], ['ひと', 'hito']],
  },
  {
    kanji: '国',
    readings: [['こく', 'koku'], ['くに', 'kuni']],
  },
  {
    kanji: '会',
    readings: [['かい', 'kai'], ['あう', 'au']],
  },
  {
    kanji: '人',
    readings: [['じん', 'jin'], ['にん', 'nin'], ['ひと', 'hito']],
  },
  {
    kanji: '年',
    readings: [['ねん', 'nen'], ['とし', 'toshi']],
  },
  {
    kanji: '大',
    readings: [['だい', 'dai'], ['おお', 'oo']],
  },
  {
    kanji: '十',
    readings: [['じゅう', 'juu'], ['とお', 'too']],
  },
  {
    kanji: '二',
    readings: [['に', 'ni'], ['ふた', 'futa']],
  },
  {
    kanji: '本',
    readings: [['ほん', 'hon'], ['もと', 'moto']],
  },
  {
    kanji: '中',
    readings: [['ちゅう', 'chuu'], ['なか', 'naka']],
  },
  {
    kanji: '長',
    readings: [['ちょう', 'chou'], ['ながい', 'nagai']],
  },
  {
    kanji: '出',
    readings: [['しゅつ', 'shutsu'], ['でる', 'deru']],
  },
  {
    kanji: '三',
    readings: [['さん', 'san'], ['み', 'mi']],
  },
  {
    kanji: '時',
    readings: [['じ', 'ji'], ['とき', 'toki']],
  },
  {
    kanji: '行',
    readings: [['こう', 'kou'], ['いく', 'iku']],
  },
  {
    kanji: '社',
    readings: [['しゃ', 'sha'], ['やしろ', 'yashiro']],
  },
  {
    kanji: '見',
    readings: [['けん', 'ken'], ['みる', 'miru']],
  },
  {
    kanji: '月',
    readings: [['げつ', 'getsu'], ['がつ', 'gatsu'], ['つき', 'tsuki']],
  },
  {
    kanji: '分',
    readings: [['ふん', 'fun'], ['わかる', 'wakaru']],
  },
  {
    kanji: '後',
    readings: [['ご', 'go'], ['あと', 'ato'], ['うしろ', 'ushiro']],
  },
  {
    kanji: '前',
    readings: [['ぜん', 'zen'], ['まえ', 'mae']],
  },
  {
    kanji: '生',
    readings: [['せい', 'sei'], ['いきる', 'ikiru'], ['うまれる', 'umareru']],
  },
  {
    kanji: '五',
    readings: [['ご', 'go'], ['いつ', 'itsu']],
  },
  {
    kanji: '間',
    readings: [['かん', 'kan'], ['あいだ', 'aida']],
  },
  {
    kanji: '上',
    readings: [['じょう', 'jou'], ['うえ', 'ue'], ['あがる', 'agaru']],
  },
  {
    kanji: '東',
    readings: [['とう', 'tou'], ['ひがし', 'higashi']],
  },
  {
    kanji: '四',
    readings: [['し', 'shi'], ['よん', 'yon'], ['よ', 'yo']],
  },
  {
    kanji: '今',
    readings: [['こん', 'kon'], ['いま', 'ima']],
  },
  {
    kanji: '新',
    readings: [['しん', 'shin'], ['あたらしい', 'atarashii']],
  },
  {
    kanji: '金',
    readings: [['きん', 'kin'], ['かね', 'kane']],
  },
  {
    kanji: '九',
    readings: [['きゅう', 'kyuu'], ['く', 'ku'], ['ここの', 'kokono']],
  },
  {
    kanji: '入',
    readings: [['にゅう', 'nyuu'], ['はいる', 'hairu']],
  },
  {
    kanji: '立',
    readings: [['りつ', 'ritsu'], ['たつ', 'tatsu']],
  },
  {
    kanji: '手',
    readings: [['しゅ', 'shu'], ['て', 'te']],
  },
  {
    kanji: '学',
    readings: [['がく', 'gaku'], ['まなぶ', 'manabu']],
  },
  {
    kanji: '高',
    readings: [['こう', 'kou'], ['たかい', 'takai']],
  },
  {
    kanji: '円',
    readings: [['えん', 'en'], ['まるい', 'marui']],
  },
  {
    kanji: '子',
    readings: [['し', 'shi'], ['こ', 'ko']],
  },
  {
    kanji: '目',
    readings: [['もく', 'moku'], ['め', 'me']],
  },
  {
    kanji: '外',
    readings: [['がい', 'gai'], ['そと', 'soto']],
  },
  {
    kanji: '言',
    readings: [['げん', 'gen'], ['いう', 'iu'], ['こと', 'koto']],
  },
  {
    kanji: '八',
    readings: [['はち', 'hachi'], ['や', 'ya']],
  },
  {
    kanji: '六',
    readings: [['ろく', 'roku'], ['む', 'mu']],
  },
  {
    kanji: '下',
    readings: [['か', 'ka'], ['した', 'shita'], ['さがる', 'sagaru']],
  },
  {
    kanji: '来',
    readings: [['らい', 'rai'], ['くる', 'kuru']],
  },
  {
    kanji: '気',
    readings: [['き', 'ki'], ['け', 'ke']],
  },
  {
    kanji: '小',
    readings: [['しょう', 'shou'], ['ちいさい', 'chiisai']],
  },
  {
    kanji: '七',
    readings: [['しち', 'shichi'], ['なな', 'nana']],
  },
  {
    kanji: '山',
    readings: [['さん', 'san'], ['やま', 'yama']],
  },
  {
    kanji: '話',
    readings: [['わ', 'wa'], ['はなす', 'hanasu'], ['はなし', 'hanashi']],
  },
  {
    kanji: '多',
    readings: [['た', 'ta'], ['おおい', 'ooi']],
  },
  {
    kanji: '安',
    readings: [['あん', 'an'], ['やすい', 'yasui']],
  },
  {
    kanji: '女',
    readings: [['じょ', 'jo'], ['おんな', 'onna']],
  },
  {
    kanji: '北',
    readings: [['ほく', 'hoku'], ['きた', 'kita']],
  },
  {
    kanji: '午',
    readings: [['ご', 'go']],
  },
  {
    kanji: '百',
    readings: [['ひゃく', 'hyaku']],
  },
  {
    kanji: '書',
    readings: [['しょ', 'sho'], ['かく', 'kaku']],
  },
  {
    kanji: '先',
    readings: [['せん', 'sen'], ['さき', 'saki']],
  },
  {
    kanji: '名',
    readings: [['めい', 'mei'], ['な', 'na']],
  },
  {
    kanji: '川',
    readings: [['せん', 'sen'], ['かわ', 'kawa']],
  },
  {
    kanji: '千',
    readings: [['せん', 'sen'], ['ち', 'chi']],
  },
  {
    kanji: '道',
    readings: [['どう', 'dou'], ['みち', 'michi']],
  },
  {
    kanji: '水',
    readings: [['すい', 'sui'], ['みず', 'mizu']],
  },
  {
    kanji: '半',
    readings: [['はん', 'han'], ['なかば', 'nakaba']],
  },
  {
    kanji: '男',
    readings: [['だん', 'dan'], ['おとこ', 'otoko']],
  },
  {
    kanji: '西',
    readings: [['せい', 'sei'], ['にし', 'nishi']],
  },
  {
    kanji: '電',
    readings: [['でん', 'den']],
  },
  {
    kanji: '口',
    readings: [['こう', 'kou'], ['くち', 'kuchi']],
  },
  {
    kanji: '少',
    readings: [['しょう', 'shou'], ['すくない', 'sukunai'], ['すこし', 'sukoshi']],
  },
  {
    kanji: '校',
    readings: [['こう', 'kou']],
  },
  {
    kanji: '語',
    readings: [['ご', 'go'], ['かたる', 'kataru']],
  },
  {
    kanji: '空',
    readings: [['くう', 'kuu'], ['そら', 'sora']],
  },
  {
    kanji: '土',
    readings: [['ど', 'do'], ['つち', 'tsuchi']],
  },
  {
    kanji: '木',
    readings: [['もく', 'moku'], ['き', 'ki']],
  },
  {
    kanji: '聞',
    readings: [['ぶん', 'bun'], ['きく', 'kiku']],
  },
  {
    kanji: '食',
    readings: [['しょく', 'shoku'], ['たべる', 'taberu']],
  },
  {
    kanji: '車',
    readings: [['しゃ', 'sha'], ['くるま', 'kuruma']],
  },
  {
    kanji: '何',
    readings: [['か', 'ka'], ['なに', 'nani'], ['なん', 'nan']],
  },
  {
    kanji: '南',
    readings: [['なん', 'nan'], ['みなみ', 'minami']],
  },
  {
    kanji: '足',
    readings: [['そく', 'soku'], ['あし', 'ashi'], ['たる', 'taru']],
  },
  {
    kanji: '万',
    readings: [['まん', 'man'], ['ばん', 'ban']],
  },
  {
    kanji: '店',
    readings: [['てん', 'ten'], ['みせ', 'mise']],
  },
  {
    kanji: '毎',
    readings: [['まい', 'mai']],
  },
  {
    kanji: '白',
    readings: [['はく', 'haku'], ['しろ', 'shiro'], ['しろい', 'shiroi']],
  },
  {
    kanji: '古',
    readings: [['こ', 'ko'], ['ふるい', 'furui']],
  },
  {
    kanji: '天',
    readings: [['てん', 'ten'], ['あめ', 'ame']],
  },
  {
    kanji: '買',
    readings: [['ばい', 'bai'], ['かう', 'kau']],
  },
  {
    kanji: '週',
    readings: [['しゅう', 'shuu']],
  },
  {
    kanji: '母',
    readings: [['ぼ', 'bo'], ['はは', 'haha'], ['かあ', 'kaa']],
  },
  {
    kanji: '火',
    readings: [['か', 'ka'], ['ひ', 'hi']],
  },
  {
    kanji: '花',
    readings: [['か', 'ka'], ['はな', 'hana']],
  },
  {
    kanji: '右',
    readings: [['う', 'u'], ['みぎ', 'migi']],
  },
  {
    kanji: '読',
    readings: [['どく', 'doku'], ['よむ', 'yomu']],
  },
  {
    kanji: '友',
    readings: [['ゆう', 'yuu'], ['とも', 'tomo']],
  },
  {
    kanji: '左',
    readings: [['さ', 'sa'], ['ひだり', 'hidari']],
  },
  {
    kanji: '休',
    readings: [['きゅう', 'kyuu'], ['やすむ', 'yasumu']],
  },
  {
    kanji: '父',
    readings: [['ふ', 'fu'], ['ちち', 'chichi'], ['とう', 'tou']],
  },
  {
    kanji: '駅',
    readings: [['えき', 'eki']],
  },
  {
    kanji: '雨',
    readings: [['う', 'u'], ['あめ', 'ame']],
  },
  {
    kanji: '飲',
    readings: [['いん', 'in'], ['のむ', 'nomu']],
  },
  {
    kanji: '魚',
    readings: [['ぎょ', 'gyo'], ['さかな', 'sakana']],
  },
  {
    kanji: '耳',
    readings: [['じ', 'ji'], ['みみ', 'mimi']],
  },
]

export function createN5KanjiDeck(now = Date.now()): Deck {
  return {
    id: N5_KANJI_DECK_ID,
    name: '',
    nameJp: 'N5 漢字',
    description: '',
    accent: '#3F7D62',
    builtin: true,
    defaultTemplate: 'kanji',
    createdAt: now,
  }
}

export function createN5KanjiCards(now = Date.now()): Card[] {
  return N5_KANJI.map((entry, index) => {
    const number = String(index + 1).padStart(3, '0')
    return {
      id: `${N5_KANJI_DECK_ID}-${number}`,
      deckId: N5_KANJI_DECK_ID,
      template: 'kanji',
      front: entry.kanji,
      reading: '',
      meaning: '',
      note: '',
      mnemonic: '',
      tags: ['N5'],
      jlpt: 5,
      readings: entry.readings.map(([kana, transcription], readingIndex) => ({
        id: `reading-${number}-${readingIndex + 1}`,
        kana,
        transcription,
      })),
      group: 'custom',
      order: index + 1,
      srs: freshSrs(),
      createdAt: now,
    }
  })
}
