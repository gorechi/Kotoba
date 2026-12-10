import type { Card, Deck } from '../types'
import { freshSrs } from '../lib/srs'
import { N4_KANJI_DECK_ID, N4_KANJI_PACK_ID } from './kanji-ids'

export { N4_KANJI_DECK_ID, N4_KANJI_PACK_ID }

interface N4KanjiEntry {
  kanji: string
  /** [кана, ромадзи] */
  readings: [string, string][]
}

const N4_KANJI: N4KanjiEntry[] = [
  {
    kanji: '同',
    readings: [['どう', 'dou'], ['おなじ', 'onaji']],
  },
  {
    kanji: '事',
    readings: [['じ', 'ji'], ['ず', 'zu'], ['こと', 'koto'], ['つかう', 'tsukau']],
  },
  {
    kanji: '自',
    readings: [['じ', 'ji'], ['し', 'shi'], ['みずから', 'mizukara'], ['おのずから', 'onozukara']],
  },
  {
    kanji: '民',
    readings: [['みん', 'min'], ['たみ', 'tami']],
  },
  {
    kanji: '発',
    readings: [['はつ', 'hatsu'], ['ほつ', 'hotsu'], ['たつ', 'tatsu'], ['あばく', 'abaku']],
  },
  {
    kanji: '者',
    readings: [['しゃ', 'sha'], ['もの', 'mono']],
  },
  {
    kanji: '地',
    readings: [['ち', 'chi'], ['じ', 'ji']],
  },
  {
    kanji: '合',
    readings: [['ごう', 'gou'], ['がっ', 'ga'], ['あう', 'au']],
  },
  {
    kanji: '市',
    readings: [['し', 'shi'], ['いち', 'ichi']],
  },
  {
    kanji: '業',
    readings: [['ぎょう', 'gyou'], ['ごう', 'gou'], ['わざ', 'waza']],
  },
  {
    kanji: '方',
    readings: [['ほう', 'hou'], ['かた', 'kata']],
  },
  {
    kanji: '回',
    readings: [['かい', 'kai'], ['え', 'e'], ['まわる', 'mawaru']],
  },
  {
    kanji: '場',
    readings: [['じょう', 'jou'], ['ちょう', 'chou'], ['ば', 'ba']],
  },
  {
    kanji: '員',
    readings: [['いん', 'in']],
  },
  {
    kanji: '開',
    readings: [['かい', 'kai'], ['ひらく', 'hiraku'], ['ひらき', 'hiraki']],
  },
  {
    kanji: '力',
    readings: [['りょく', 'ryoku'], ['りき', 'riki'], ['ちから', 'chikara']],
  },
  {
    kanji: '問',
    readings: [['もん', 'mon'], ['とう', 'tou'], ['とい', 'toi']],
  },
  {
    kanji: '代',
    readings: [['だい', 'dai'], ['たい', 'tai'], ['かわる', 'kawaru']],
  },
  {
    kanji: '明',
    readings: [['めい', 'mei'], ['みょう', 'myou'], ['あかり', 'akari'], ['あかるい', 'akarui']],
  },
  {
    kanji: '動',
    readings: [['どう', 'dou'], ['うごく', 'ugoku'], ['うごかす', 'ugokasu']],
  },
  {
    kanji: '京',
    readings: [['きょう', 'kyou'], ['けい', 'kei'], ['みやこ', 'miyako']],
  },
  {
    kanji: '通',
    readings: [['つう', 'tsuu'], ['つ', 'tsu'], ['とおる', 'tooru'], ['とおり', 'toori']],
  },
  {
    kanji: '理',
    readings: [['り', 'ri'], ['ことわり', 'kotowari']],
  },
  {
    kanji: '体',
    readings: [['たい', 'tai'], ['てい', 'tei'], ['からだ', 'karada'], ['かたち', 'katachi']],
  },
  {
    kanji: '田',
    readings: [['でん', 'den'], ['た', 'ta']],
  },
  {
    kanji: '主',
    readings: [['しゅ', 'shu'], ['す', 'su'], ['ぬし', 'nushi'], ['おも', 'omo']],
  },
  {
    kanji: '題',
    readings: [['だい', 'dai']],
  },
  {
    kanji: '首',
    readings: [['しゅ', 'shu'], ['くび', 'kubi']],
  },
  {
    kanji: '意',
    readings: [['い', 'i']],
  },
  {
    kanji: '不',
    readings: [['ふ', 'fu'], ['ぶ', 'bu']],
  },
  {
    kanji: '作',
    readings: [['さく', 'saku'], ['さ', 'sa'], ['つくる', 'tsukuru'], ['つくり', 'tsukuri']],
  },
  {
    kanji: '用',
    readings: [['よう', 'you'], ['もちいる', 'mochiiru']],
  },
  {
    kanji: '度',
    readings: [['ど', 'do'], ['と', 'to'], ['たび', 'tabi'], ['たい', 'tai']],
  },
  {
    kanji: '強',
    readings: [['きょう', 'kyou'], ['ごう', 'gou'], ['つよい', 'tsuyoi'], ['つよまる', 'tsuyomaru']],
  },
  {
    kanji: '持',
    readings: [['じ', 'ji'], ['もつ', 'motsu'], ['もち', 'mochi']],
  },
  {
    kanji: '野',
    readings: [['や', 'ya'], ['しょ', 'sho'], ['の', 'no']],
  },
  {
    kanji: '都',
    readings: [['と', 'to'], ['つ', 'tsu'], ['みやこ', 'miyako']],
  },
  {
    kanji: '以',
    readings: [['い', 'i'], ['もって', 'motte']],
  },
  {
    kanji: '思',
    readings: [['し', 'shi'], ['おもう', 'omou'], ['おもえらく', 'omoeraku']],
  },
  {
    kanji: '家',
    readings: [['か', 'ka'], ['け', 'ke'], ['いえ', 'ie'], ['や', 'ya']],
  },
  {
    kanji: '世',
    readings: [['せい', 'sei'], ['せ', 'se'], ['よ', 'yo']],
  },
  {
    kanji: '区',
    readings: [['く', 'ku'], ['おう', 'ou']],
  },
  {
    kanji: '県',
    readings: [['けん', 'ken'], ['かける', 'kakeru']],
  },
  {
    kanji: '進',
    readings: [['しん', 'shin'], ['すすむ', 'susumu'], ['すすめる', 'susumeru']],
  },
  {
    kanji: '正',
    readings: [['せい', 'sei'], ['しょう', 'shou'], ['ただしい', 'tadashii'], ['ただす', 'tadasu']],
  },
  {
    kanji: '院',
    readings: [['いん', 'in']],
  },
  {
    kanji: '心',
    readings: [['しん', 'shin'], ['こころ', 'kokoro'], ['ごころ', 'gokoro']],
  },
  {
    kanji: '界',
    readings: [['かい', 'kai']],
  },
  {
    kanji: '産',
    readings: [['さん', 'san'], ['うむ', 'umu'], ['うまれる', 'umareru']],
  },
  {
    kanji: '教',
    readings: [['きょう', 'kyou'], ['おしえる', 'oshieru'], ['おそわる', 'osowaru']],
  },
  {
    kanji: '文',
    readings: [['ぶん', 'bun'], ['もん', 'mon'], ['ふみ', 'fumi'], ['あや', 'aya']],
  },
  {
    kanji: '元',
    readings: [['げん', 'gen'], ['がん', 'gan'], ['もと', 'moto']],
  },
  {
    kanji: '重',
    readings: [['じゅう', 'juu'], ['ちょう', 'chou'], ['え', 'e'], ['おもい', 'omoi']],
  },
  {
    kanji: '近',
    readings: [['きん', 'kin'], ['こん', 'kon'], ['ちかい', 'chikai']],
  },
  {
    kanji: '考',
    readings: [['こう', 'kou'], ['かんがえる', 'kangaeru'], ['かんがえ', 'kangae']],
  },
  {
    kanji: '画',
    readings: [['が', 'ga'], ['かく', 'kaku'], ['えがく', 'egaku'], ['かくする', 'kakusuru']],
  },
  {
    kanji: '海',
    readings: [['かい', 'kai'], ['うみ', 'umi']],
  },
  {
    kanji: '売',
    readings: [['ばい', 'bai'], ['うる', 'uru'], ['うれる', 'ureru']],
  },
  {
    kanji: '知',
    readings: [['ち', 'chi'], ['しる', 'shiru'], ['しらせる', 'shiraseru']],
  },
  {
    kanji: '集',
    readings: [['しゅう', 'shuu'], ['あつまる', 'atsumaru'], ['あつめる', 'atsumeru']],
  },
  {
    kanji: '別',
    readings: [['べつ', 'betsu'], ['わかれる', 'wakareru'], ['わける', 'wakeru']],
  },
  {
    kanji: '物',
    readings: [['ぶつ', 'butsu'], ['もつ', 'motsu'], ['もの', 'mono']],
  },
  {
    kanji: '引',
    readings: [['いん', 'in'], ['ひく', 'hiku'], ['ひき', 'hiki']],
  },
  {
    kanji: '使',
    readings: [['し', 'shi'], ['つかう', 'tsukau'], ['つかい', 'tsukai']],
  },
  {
    kanji: '所',
    readings: [['しょ', 'sho'], ['ところ', 'tokoro']],
  },
  {
    kanji: '品',
    readings: [['ひん', 'hin'], ['ほん', 'hon'], ['しな', 'shina']],
  },
  {
    kanji: '計',
    readings: [['けい', 'kei'], ['はかる', 'hakaru'], ['はからう', 'hakarau']],
  },
  {
    kanji: '死',
    readings: [['し', 'shi'], ['しぬ', 'shinu'], ['しに', 'shini']],
  },
  {
    kanji: '特',
    readings: [['とく', 'toku']],
  },
  {
    kanji: '私',
    readings: [['し', 'shi'], ['わたくし', 'watakushi'], ['わたし', 'watashi']],
  },
  {
    kanji: '始',
    readings: [['し', 'shi'], ['はじめる', 'hajimeru']],
  },
  {
    kanji: '朝',
    readings: [['ちょう', 'chou'], ['あさ', 'asa']],
  },
  {
    kanji: '村',
    readings: [['そん', 'son'], ['むら', 'mura']],
  },
  {
    kanji: '運',
    readings: [['うん', 'un'], ['はこぶ', 'hakobu']],
  },
  {
    kanji: '終',
    readings: [['しゅう', 'shuu'], ['おわる', 'owaru']],
  },
  {
    kanji: '台',
    readings: [['だい', 'dai'], ['たい', 'tai'], ['うてな', 'utena'], ['われ', 'ware']],
  },
  {
    kanji: '広',
    readings: [['こう', 'kou'], ['ひろい', 'hiroi'], ['ひろまる', 'hiromaru']],
  },
  {
    kanji: '住',
    readings: [['じゅう', 'juu'], ['ぢゅう', 'juu'], ['すむ', 'sumu'], ['すまう', 'sumau']],
  },
  {
    kanji: '真',
    readings: [['しん', 'shin'], ['ま', 'ma']],
  },
  {
    kanji: '有',
    readings: [['ゆう', 'yuu'], ['う', 'u'], ['ある', 'aru']],
  },
  {
    kanji: '町',
    readings: [['ちょう', 'chou'], ['まち', 'machi']],
  },
  {
    kanji: '料',
    readings: [['りょう', 'ryou']],
  },
  {
    kanji: '工',
    readings: [['こう', 'kou'], ['く', 'ku']],
  },
  {
    kanji: '建',
    readings: [['けん', 'ken'], ['こん', 'kon'], ['たてる', 'tateru'], ['たて', 'tate']],
  },
  {
    kanji: '急',
    readings: [['きゅう', 'kyuu'], ['いそぐ', 'isogu'], ['いそぎ', 'isogi']],
  },
  {
    kanji: '止',
    readings: [['し', 'shi'], ['とまる', 'tomaru'], ['どまり', 'domari']],
  },
  {
    kanji: '送',
    readings: [['そう', 'sou'], ['おくる', 'okuru']],
  },
  {
    kanji: '切',
    readings: [['せつ', 'setsu'], ['さい', 'sai'], ['きる', 'kiru']],
  },
  {
    kanji: '説',
    readings: [['せつ', 'setsu'], ['ぜい', 'zei'], ['とく', 'toku']],
  },
  {
    kanji: '転',
    readings: [['てん', 'ten'], ['ころがる', 'korogaru'], ['ころげる', 'korogeru']],
  },
  {
    kanji: '研',
    readings: [['けん', 'ken'], ['とぐ', 'togu']],
  },
  {
    kanji: '究',
    readings: [['きゅう', 'kyuu'], ['く', 'ku'], ['きわめる', 'kiwameru']],
  },
  {
    kanji: '楽',
    readings: [['がく', 'gaku'], ['らく', 'raku'], ['たのしい', 'tanoshii'], ['たのしむ', 'tanoshimu']],
  },
  {
    kanji: '起',
    readings: [['き', 'ki'], ['おきる', 'okiru'], ['おこる', 'okoru']],
  },
  {
    kanji: '着',
    readings: [['ちゃく', 'chaku'], ['じゃく', 'jaku'], ['きる', 'kiru'], ['ぎ', 'gi']],
  },
  {
    kanji: '乗',
    readings: [['じょう', 'jou'], ['しょう', 'shou'], ['のる', 'noru'], ['のり', 'nori']],
  },
  {
    kanji: '病',
    readings: [['びょう', 'byou'], ['へい', 'hei'], ['やむ', 'yamu'], ['やみ', 'yami']],
  },
  {
    kanji: '声',
    readings: [['せい', 'sei'], ['しょう', 'shou'], ['こえ', 'koe'], ['こわ', 'kowa']],
  },
  {
    kanji: '質',
    readings: [['しつ', 'shitsu'], ['しち', 'shichi'], ['たち', 'tachi'], ['ただす', 'tadasu']],
  },
  {
    kanji: '待',
    readings: [['たい', 'tai'], ['まつ', 'matsu'], ['まち', 'machi']],
  },
  {
    kanji: '試',
    readings: [['し', 'shi'], ['こころみる', 'kokoromiru'], ['ためす', 'tamesu']],
  },
  {
    kanji: '族',
    readings: [['ぞく', 'zoku']],
  },
  {
    kanji: '銀',
    readings: [['ぎん', 'gin'], ['しろがね', 'shirogane']],
  },
  {
    kanji: '早',
    readings: [['そう', 'sou'], ['さっ', 'sa'], ['はやい', 'hayai'], ['はや', 'haya']],
  },
  {
    kanji: '映',
    readings: [['えい', 'ei'], ['うつる', 'utsuru'], ['うつす', 'utsusu']],
  },
  {
    kanji: '親',
    readings: [['しん', 'shin'], ['おや', 'oya']],
  },
  {
    kanji: '験',
    readings: [['けん', 'ken'], ['げん', 'gen'], ['あかし', 'akashi'], ['しるし', 'shirushi']],
  },
  {
    kanji: '働',
    readings: [['どう', 'dou'], ['はたらく', 'hataraku']],
  },
  {
    kanji: '好',
    readings: [['こう', 'kou'], ['このむ', 'konomu'], ['すく', 'suku']],
  },
  {
    kanji: '英',
    readings: [['えい', 'ei'], ['はなぶさ', 'hanabusa']],
  },
  {
    kanji: '頭',
    readings: [['とう', 'tou'], ['ず', 'zu'], ['あたま', 'atama'], ['かしら', 'kashira']],
  },
  {
    kanji: '低',
    readings: [['てい', 'tei'], ['ひくい', 'hikui'], ['ひくめる', 'hikumeru']],
  },
  {
    kanji: '医',
    readings: [['い', 'i'], ['いやす', 'iyasu'], ['いする', 'isuru']],
  },
  {
    kanji: '仕',
    readings: [['し', 'shi'], ['じ', 'ji'], ['つかえる', 'tsukaeru']],
  },
  {
    kanji: '去',
    readings: [['きょ', 'kyo'], ['こ', 'ko'], ['さる', 'saru']],
  },
  {
    kanji: '味',
    readings: [['み', 'mi'], ['あじ', 'aji'], ['あじわう', 'ajiwau']],
  },
  {
    kanji: '門',
    readings: [['もん', 'mon'], ['かど', 'kado'], ['と', 'to']],
  },
  {
    kanji: '写',
    readings: [['しゃ', 'sha'], ['じゃ', 'ja'], ['うつす', 'utsusu'], ['うつる', 'utsuru']],
  },
  {
    kanji: '字',
    readings: [['じ', 'ji'], ['あざ', 'aza'], ['あざな', 'azana']],
  },
  {
    kanji: '答',
    readings: [['とう', 'tou'], ['こたえる', 'kotaeru'], ['こたえ', 'kotae']],
  },
  {
    kanji: '夜',
    readings: [['や', 'ya'], ['よ', 'yo'], ['よる', 'yoru']],
  },
  {
    kanji: '音',
    readings: [['おん', 'on'], ['いん', 'in'], ['おと', 'oto'], ['ね', 'ne']],
  },
  {
    kanji: '注',
    readings: [['ちゅう', 'chuu'], ['そそぐ', 'sosogu'], ['さす', 'sasu']],
  },
  {
    kanji: '帰',
    readings: [['き', 'ki'], ['かえる', 'kaeru'], ['かえす', 'kaesu']],
  },
  {
    kanji: '歌',
    readings: [['か', 'ka'], ['うた', 'uta'], ['うたう', 'utau']],
  },
  {
    kanji: '光',
    readings: [['こう', 'kou'], ['ひかる', 'hikaru'], ['ひかり', 'hikari']],
  },
  {
    kanji: '悪',
    readings: [['あく', 'aku'], ['お', 'o'], ['わるい', 'warui'], ['わる', 'waru']],
  },
  {
    kanji: '図',
    readings: [['ず', 'zu'], ['と', 'to'], ['え', 'e'], ['はかる', 'hakaru']],
  },
  {
    kanji: '室',
    readings: [['しつ', 'shitsu'], ['むろ', 'muro']],
  },
  {
    kanji: '太',
    readings: [['たい', 'tai'], ['た', 'ta'], ['ふとい', 'futoi'], ['ふとる', 'futoru']],
  },
  {
    kanji: '歩',
    readings: [['ほ', 'ho'], ['ぶ', 'bu'], ['あるく', 'aruku'], ['あゆむ', 'ayumu']],
  },
  {
    kanji: '風',
    readings: [['ふう', 'fuu'], ['ふ', 'fu'], ['かぜ', 'kaze'], ['かざ', 'kaza']],
  },
  {
    kanji: '紙',
    readings: [['し', 'shi'], ['かみ', 'kami']],
  },
  {
    kanji: '黒',
    readings: [['こく', 'koku'], ['くろ', 'kuro'], ['くろずむ', 'kurozumu']],
  },
  {
    kanji: '春',
    readings: [['しゅん', 'shun'], ['はる', 'haru']],
  },
  {
    kanji: '赤',
    readings: [['せき', 'seki'], ['しゃく', 'shaku'], ['あか', 'aka']],
  },
  {
    kanji: '青',
    readings: [['せい', 'sei'], ['しょう', 'shou'], ['あお', 'ao']],
  },
  {
    kanji: '森',
    readings: [['しん', 'shin'], ['もり', 'mori']],
  },
  {
    kanji: '館',
    readings: [['かん', 'kan'], ['やかた', 'yakata'], ['たて', 'tate']],
  },
  {
    kanji: '屋',
    readings: [['おく', 'oku'], ['や', 'ya']],
  },
  {
    kanji: '色',
    readings: [['しょく', 'shoku'], ['しき', 'shiki'], ['いろ', 'iro']],
  },
  {
    kanji: '走',
    readings: [['そう', 'sou'], ['はしる', 'hashiru']],
  },
  {
    kanji: '秋',
    readings: [['しゅう', 'shuu'], ['あき', 'aki'], ['とき', 'toki']],
  },
  {
    kanji: '林',
    readings: [['りん', 'rin'], ['はやし', 'hayashi']],
  },
  {
    kanji: '夏',
    readings: [['か', 'ka'], ['が', 'ga'], ['なつ', 'natsu']],
  },
  {
    kanji: '顔',
    readings: [['がん', 'gan'], ['かお', 'kao']],
  },
  {
    kanji: '短',
    readings: [['たん', 'tan'], ['みじかい', 'mijikai']],
  },
  {
    kanji: '薬',
    readings: [['やく', 'yaku'], ['くすり', 'kusuri']],
  },
  {
    kanji: '習',
    readings: [['しゅう', 'shuu'], ['じゅ', 'ju'], ['ならう', 'narau'], ['ならい', 'narai']],
  },
  {
    kanji: '便',
    readings: [['べん', 'ben'], ['びん', 'bin'], ['たより', 'tayori']],
  },
  {
    kanji: '洋',
    readings: [['よう', 'you']],
  },
  {
    kanji: '旅',
    readings: [['りょ', 'ryo'], ['たび', 'tabi']],
  },
  {
    kanji: '軽',
    readings: [['けい', 'kei'], ['きょう', 'kyou'], ['かるい', 'karui'], ['かろやか', 'karoyaka']],
  },
  {
    kanji: '池',
    readings: [['ち', 'chi'], ['いけ', 'ike']],
  },
  {
    kanji: '服',
    readings: [['ふく', 'fuku']],
  },
  {
    kanji: '遠',
    readings: [['えん', 'en'], ['おん', 'on'], ['とおい', 'tooi']],
  },
  {
    kanji: '夕',
    readings: [['せき', 'seki'], ['ゆう', 'yuu']],
  },
  {
    kanji: '借',
    readings: [['しゃく', 'shaku'], ['かりる', 'kariru']],
  },
  {
    kanji: '曜',
    readings: [['よう', 'you']],
  },
  {
    kanji: '弱',
    readings: [['じゃく', 'jaku'], ['よわい', 'yowai'], ['よわる', 'yowaru']],
  },
  {
    kanji: '肉',
    readings: [['にく', 'niku'], ['しし', 'shishi']],
  },
  {
    kanji: '貸',
    readings: [['たい', 'tai'], ['かす', 'kasu'], ['かし', 'kashi']],
  },
  {
    kanji: '堂',
    readings: [['どう', 'dou']],
  },
  {
    kanji: '暗',
    readings: [['あん', 'an'], ['くらい', 'kurai'], ['くらむ', 'kuramu']],
  },
  {
    kanji: '鳥',
    readings: [['ちょう', 'chou'], ['とり', 'tori']],
  },
  {
    kanji: '飯',
    readings: [['はん', 'han'], ['めし', 'meshi']],
  },
  {
    kanji: '勉',
    readings: [['べん', 'ben'], ['つとめる', 'tsutomeru']],
  },
  {
    kanji: '冬',
    readings: [['とう', 'tou'], ['ふゆ', 'fuyu']],
  },
  {
    kanji: '昼',
    readings: [['ちゅう', 'chuu'], ['ひる', 'hiru']],
  },
  {
    kanji: '茶',
    readings: [['ちゃ', 'cha'], ['さ', 'sa']],
  },
  {
    kanji: '弟',
    readings: [['てい', 'tei'], ['だい', 'dai'], ['おとうと', 'otouto']],
  },
  {
    kanji: '洗',
    readings: [['せん', 'sen'], ['あらう', 'arau']],
  },
  {
    kanji: '牛',
    readings: [['ぎゅう', 'gyuu'], ['うし', 'ushi']],
  },
  {
    kanji: '兄',
    readings: [['けい', 'kei'], ['きょう', 'kyou'], ['あに', 'ani']],
  },
  {
    kanji: '犬',
    readings: [['けん', 'ken'], ['いぬ', 'inu']],
  },
  {
    kanji: '菜',
    readings: [['さい', 'sai'], ['な', 'na']],
  },
  {
    kanji: '暑',
    readings: [['しょ', 'sho'], ['あつい', 'atsui']],
  },
  {
    kanji: '妹',
    readings: [['まい', 'mai'], ['いもうと', 'imouto']],
  },
  {
    kanji: '寒',
    readings: [['かん', 'kan'], ['さむい', 'samui']],
  },
  {
    kanji: '姉',
    readings: [['し', 'shi'], ['あね', 'ane'], ['はは', 'haha']],
  },
  {
    kanji: '漢',
    readings: [['かん', 'kan']],
  },
]

export function createN4KanjiDeck(now = Date.now()): Deck {
  return {
    id: N4_KANJI_DECK_ID,
    name: '',
    nameJp: 'N4 漢字',
    description: '',
    accent: '#6C5AA8',
    builtin: true,
    defaultTemplate: 'kanji',
    createdAt: now,
  }
}

export function createN4KanjiCards(now = Date.now()): Card[] {
  return N4_KANJI.map((entry, index) => {
    const number = String(index + 1).padStart(3, '0')
    return {
      id: `${N4_KANJI_DECK_ID}-${number}`,
      deckId: N4_KANJI_DECK_ID,
      template: 'kanji',
      front: entry.kanji,
      reading: '',
      meaning: '',
      note: '',
      mnemonic: '',
      tags: ['N4'],
      jlpt: 4,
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
