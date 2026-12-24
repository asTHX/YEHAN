import { ClueId } from './clues';

export type PosterArchetype =
  | 'grid-radar'
  | 'halftone-blocks'
  | 'diagonal-strata'
  | 'concentric-stamp'
  | 'barcode-monolith'
  | 'coordinate-cross';

export interface PostcardSecretMark {
  clueId: ClueId;
  /** Short visible cryptic mark printed in corner/postal slot on card back */
  markValue: string;
  /** Label describing the physical mark */
  markLabel: string;
  /** True for PC-04 blind-embossed 0.420 mark that glows warm orange when touched/warmed */
  isBlindEmbossed?: boolean;
  /** True when two postcards (PC-02 + PC-05) form a split steel stamp C64-40__ + __73 */
  splitPart?: 'left' | 'right';
}

export interface Postcard {
  id: string;
  issueNumber: string;
  districtCode: string;
  nodeId: string;
  location: string;
  coords: string;
  frequencyRef: number;
  dateStamp: string;
  archetype: PosterArchetype;
  headlineEn: string;
  subline: string;
  letter: string[];
  signOff: string;
  postalDigits: string[];
  secretMark: PostcardSecretMark;
  seed: number;
}

export interface UserEchoPostcard {
  id: string;
  district: string;
  mood: string;
  message: string;
  createdAt: string;
  frequencyRef: number;
}

export const POSTCARDS: Postcard[] = [
  {
    id: 'pc-01',
    issueNumber: '01',
    districtCode: 'NORTH-04',
    nodeId: 'NODE-02',
    location: '四号热电厂北门',
    coords: '44°13\'02"N · 125°17\'55"E',
    frequencyRef: 88.6,
    dateStamp: '1998.11.24 / 01:40',
    archetype: 'halftone-blocks',
    headlineEn: 'THERMAL PLANT N-GATE',
    subline: '七号辅机封墙 · 冷却塔白雾 78m',
    letter: [
      '北门传达室换了新电暖器，老王把鞋垫烤焦了一只，全屋一股羊膻味。',
      '保安亭炉子上的铝壶开了，盖子顶得当当响。顺便说，邮编栏右下角那四个字不是错印。',
    ],
    signOff: '汽机车间夜班 · 铅笔涂改邮编',
    postalDigits: ['0', '9', '0', '4', '0', '7'],
    secretMark: {
      clueId: 'CLUE-01',
      markValue: '0407',
      markLabel: '铅笔改写邮编',
    },
    seed: 104,
  },
  {
    id: 'pc-02',
    issueNumber: '02',
    districtCode: 'WEST-BR',
    nodeId: 'NODE-03',
    location: '西站人行天桥',
    coords: '44°11\'45"N · 125°19\'22"E',
    frequencyRef: 91.4,
    dateStamp: '1999.01.08 / 02:15',
    archetype: 'diagonal-strata',
    headlineEn: 'WEST OVERPASS',
    subline: '跨八股道钢桁架 · 铁板麻脚',
    letter: [
      '天桥东头那两根日光灯管又不亮了，黑漆漆一节，过火车时铁板麻脚。',
      '栏杆最底下的槽缝里卡着半张蓝白行李托运联，收件人那栏叫雨淋糊了，撕口正好切断车号。',
    ],
    signOff: '第 4 根立柱白粉笔迹 · 11.19',
    postalDigits: ['0', '9', '4', '0', '0', '2'],
    secretMark: {
      clueId: 'CLUE-04',
      markValue: 'C64-40__',
      markLabel: '撕口托运联半截车号',
      splitPart: 'left',
    },
    seed: 219,
  },
  {
    id: 'pc-03',
    issueNumber: '03',
    districtCode: 'COAL-B3',
    nodeId: 'NODE-04',
    location: '煤建院 3 栋',
    coords: '44°12\'19"N · 125°19\'04"E',
    frequencyRef: 102.8,
    dateStamp: '1997.11.19 / 02:14',
    archetype: 'grid-radar',
    headlineEn: 'COAL YARD BLK.03',
    subline: '二单元值班室 · 1997 挂历红洞',
    letter: [
      '二单元的铁防盗门冬天往回缩，早上出门得用肩膀顶开。',
      '墙上那本老黄历没换，翻来翻去还是九七年十一月那一页，红铅笔戳烂了角。',
    ],
    signOff: '一楼楼梯底值班室 · 留于红双喜饭盒边',
    postalDigits: ['0', '9', '1', '1', '1', '9'],
    secretMark: {
      clueId: 'CLUE-02',
      markValue: '11·19 \'97',
      markLabel: '波浪邮戳叠印日期',
    },
    seed: 337,
  },
  {
    id: 'pc-04',
    issueNumber: '04',
    districtCode: 'PRINT-03',
    nodeId: 'NODE-05',
    location: '第三印刷厂',
    coords: '44°11\'58"N · 125°18\'12"E',
    frequencyRef: 96.2,
    dateStamp: '1998.12.30 / 02:03',
    archetype: 'concentric-stamp',
    headlineEn: 'NO.3 PRINTING MILL',
    subline: '旧排字间与废纸库 · 5 号铅字',
    letter: [
      '排字间里那股旧煤油味擦不掉，今儿帮厂里废纸称斤，抖落出几张边角裁剩的白条子。',
      '反面摸着凸凸凹凹的，压了几个数，没沾油墨，怕是以前排给锅炉房的应急条。',
    ],
    signOff: '北向天窗排字架 · 陈素芬旧工位',
    postalDigits: ['0', '9', '0', '4', '2', '0'],
    secretMark: {
      clueId: 'CLUE-03',
      markValue: '0.420',
      markLabel: '盲压铅字凹痕（轻触复温显影）',
      isBlindEmbossed: true,
    },
    seed: 451,
  },
  {
    id: 'pc-05',
    issueNumber: '05',
    districtCode: 'YARD-K7',
    nodeId: 'NODE-06',
    location: '货运编组站',
    coords: '44°11\'12"N · 125°20\'05"E',
    frequencyRef: 106.4,
    dateStamp: '1999.02.11 / 02:15',
    archetype: 'barcode-monolith',
    headlineEn: 'FREIGHT YARD K-7',
    subline: '四股道断头支线 · 铁皮炉与马灯',
    letter: [
      'K-7 房里那件老羊皮大衣硬得能站地上，右袖口烫焦了个指头大的黑圆洞。',
      '四股道往西那条断头线谁也没去管，雪早埋过轴箱了，车厢侧梁还能刮出半截钢印。',
    ],
    signOff: 'K-7 扳道房 · 罐头瓶泡茶记',
    postalDigits: ['0', '9', '4', '0', '7', '3'],
    secretMark: {
      clueId: 'CLUE-04',
      markValue: '__73',
      markLabel: '断头轨敞车钢印尾号',
      splitPart: 'right',
    },
    seed: 562,
  },
  {
    id: 'pc-06',
    issueNumber: '06',
    districtCode: 'PANEL-94',
    nodeId: 'NODE-01',
    location: '顶楼水箱间',
    coords: '44°12\'08"N · 125°18\'41"E',
    frequencyRef: 94.0,
    dateStamp: '1994.08.06 / 04:40',
    archetype: 'coordinate-cross',
    headlineEn: 'ROOFTOP PANEL 94',
    subline: '红星路 19 号顶层 · 缺角灰墙板',
    letter: [
      '顶楼水箱间漏风，窗缝糊的透明厚塑料膜一吹就响。',
      '周大姐走前说西山墙往里数第四块砖有点松，离地一米一，敲着发空，别拿大锤砸，怕把里面那铁盒震扁。',
    ],
    signOff: 'NO.0094 · 钥匙拧在暖气管弯头',
    postalDigits: ['0', '9', '0', '0', '9', '4'],
    secretMark: {
      clueId: 'CLUE-05',
      markValue: 'NO.0094 · 1.1m',
      markLabel: '右下角缺口注记',
    },
    seed: 678,
  },
];

export const ECHO_DISTRICTS: Array<{ name: string; freq: number }> = [
  { name: '四号热电厂北门', freq: 88.6 },
  { name: '西站人行天桥', freq: 91.4 },
  { name: '第三印刷厂', freq: 96.2 },
  { name: '煤建院 3 栋', freq: 102.8 },
  { name: '货运编组站', freq: 106.4 },
  { name: '顶楼水箱间', freq: 88.6 },
];

export const ECHO_MOODS = ['下夜班', '失眠', '听雪', '等车', '取暖'] as const;

/**
 * Pure local broadcast response generator: weaves a user's anonymous echo postcard
 * naturally into 88.6 or 102.8's nocturnal broadcast cadence.
 */
export function formatEchoBroadcastLine(echo: UserEchoPostcard): string {
  const templates = [
    `刚从值班室门缝塞进来一张来自「${echo.district}」的匿名回声——有人在${echo.mood}时写下：“${echo.message}” 今晚屋里炉火还没灭，你的纸条我们压在调音台玻璃底下了。`,
    `插播一则刚刚投递的街区回声：坐标「${echo.district}」，心境标注“${echo.mood}”——“${echo.message}” 收到，北纬四十四度线上这会儿还有人替你亮着灯。`,
  ];
  const idx = echo.message.length % templates.length;
  return templates[idx];
}
