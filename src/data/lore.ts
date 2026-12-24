import { VisualizerMode } from './stations';
import { WorldActId } from './worldTimeline';
import { ClueId } from './clues';

export type ActId = 'ACT_I' | 'ACT_II' | 'ACT_III';
export type WeatherSeed = 'DRY_FREEZE' | 'NW_BLOWING' | 'RIME_STILL' | 'DAWN_THAW';
export type TimeLayer = 'LIVE' | 'ARCHIVE';
export type ClueCode = '0407' | '1119' | '0420' | '4073' | '0094';
export type NodeId = 'NODE-01' | 'NODE-02' | 'NODE-03' | 'NODE-04' | 'NODE-05' | 'NODE-06';
export type QslPaperStyle = 'yellowed' | 'kraft' | 'blueprint';

export const RELAY_WORLD_FOOTNOTE =
  '楼顶私改短波中继台，将远方信号混频落回本地 94.0 MHz 转播';

export const ACT_ID_TO_WORLD_ACT: Record<ActId, WorldActId> = {
  ACT_I: 'act1',
  ACT_II: 'act2',
  ACT_III: 'act3',
};

export const WORLD_ACT_TO_ACT_ID: Record<WorldActId, ActId> = {
  act1: 'ACT_I',
  act2: 'ACT_II',
  act3: 'ACT_III',
};

export const CLUE_CODE_TO_ID: Record<ClueCode, ClueId> = {
  '0407': 'CLUE-01',
  '1119': 'CLUE-02',
  '0420': 'CLUE-03',
  '4073': 'CLUE-04',
  '0094': 'CLUE-05',
};

export const CLUE_ID_TO_CODE: Record<ClueId, ClueCode> = {
  'CLUE-01': '0407',
  'CLUE-02': '1119',
  'CLUE-03': '0420',
  'CLUE-04': '4073',
  'CLUE-05': '0094',
};

export interface WeatherSeedConfig {
  id: WeatherSeed;
  nameZh: string;
  tempRange: string;
  tempOffsetC: number;
  windSpec: string;
  noiseProfile: string;
  visualNote: string;
  snowMultiplier: number;
  windIntensity: number;
}

export const WEATHER_SEED_ORDER: WeatherSeed[] = [
  'DRY_FREEZE',
  'NW_BLOWING',
  'RIME_STILL',
  'DAWN_THAW',
];

export const WEATHER_SEEDS: Record<WeatherSeed, WeatherSeedConfig> = {
  DRY_FREEZE: {
    id: 'DRY_FREEZE',
    nameZh: '干冷晴冻',
    tempRange: '-18°C ~ -24°C',
    tempOffsetC: -4.2,
    windSpec: '静风 / 偶有阵风',
    noiseProfile: '高频空气脆响 + 远方铁轨传导',
    visualNote: '烟囱白烟直往上顶，路灯周围一圈干雾圈',
    snowMultiplier: 0.45,
    windIntensity: 0.25,
  },
  NW_BLOWING: {
    id: 'NW_BLOWING',
    nameZh: '西北白毛风',
    tempRange: '-14°C ~ -19°C',
    tempOffsetC: -1.4,
    windSpec: '西北风 5–6 级',
    noiseProfile: '持续低频风啸 + 铁皮雨搭颤动',
    visualNote: '雪不是落下来的，是被风贴着电车线横着刮过去的',
    snowMultiplier: 1.55,
    windIntensity: 1.0,
  },
  RIME_STILL: {
    id: 'RIME_STILL',
    nameZh: '雾凇静风',
    tempRange: '-12°C ~ -16°C',
    tempOffsetC: 0.8,
    windSpec: '微风 <2 级',
    noiseProfile: '极静底噪 + 冰晶坠落微响',
    visualNote: '电缆线上挂着一指厚的霜，压得电线杆微微响',
    snowMultiplier: 0.35,
    windIntensity: 0.12,
  },
  DAWN_THAW: {
    id: 'DAWN_THAW',
    nameZh: '临晨化雪',
    tempRange: '-6°C ~ -10°C',
    tempOffsetC: 6.4,
    windSpec: '偏南风 3 级',
    noiseProfile: '屋檐滴水 + 泥雪压过沥青声',
    visualNote: '窗玻璃下角化开一溜水痕，把外面路灯拉成长条',
    snowMultiplier: 0.75,
    windIntensity: 0.45,
  },
};

export function getDateWeatherSeed(date: Date = new Date()): WeatherSeed {
  const daySeed = date.getFullYear() * 372 + (date.getMonth() + 1) * 31 + date.getDate();
  return WEATHER_SEED_ORDER[daySeed % WEATHER_SEED_ORDER.length];
}

export interface NodeLore {
  id: NodeId;
  name: string;
  freq?: number;
  stationId?: VisualizerMode;
  subtitle: string;
  coordsLabel: string;
  acts: Record<ActId, string>;
  archiveNote2006: string;
  clueCode?: ClueCode;
  blueprintTitle: string;
  blueprintDrawingNo: string;
}

export const NODE_LORE: Record<NodeId, NodeLore> = {
  'NODE-01': {
    id: 'NODE-01',
    name: 'Panel 94 塔台',
    freq: 88.6,
    stationId: 'night-shift',
    subtitle: '主台总控 / 预制板编号 0094',
    coordsLabel: '煤建院东侧六层预制板顶棚 · 海拔相对 +22.4m',
    acts: {
      ACT_I:
        '铁门外头那把老黄铜锁冻住了，拿打火机烤了十来秒才拧开。电台机柜刚通电，风扇呜呜转了两圈，把落了一白天的煤灰味全吹了出来。',
      ACT_II:
        '雪不是落下来的，是被西北风贴着电车线横着刮过去的，路灯底下只剩一排斜着的亮线。桌角那碗泡面早就坨成一团，撇开上头一层白油还能凑合两口。',
      ACT_III:
        '东边天还没透亮，楼下早点铺的蒸锅先响了。我把今天的磁带贴上标签，机壳摸着还是凉的。天亮前最后一遍校准结束，准备落闸。',
    },
    archiveNote2006:
      '「九十四号预制板接缝那年补过两次沥青，还是漏风。小林走之前把备用中继线压在墙皮里头，说是留着等我退休了晚上听个响。」',
    clueCode: '0094',
    blueprintTitle: '顶棚预制板 0094 与私改短波中继接线图',
    blueprintDrawingNo: 'DWG-P94-0094',
  },
  'NODE-02': {
    id: 'NODE-02',
    name: '四号热电厂北门',
    freq: 96.2,
    stationId: 'permafrost-met',
    subtitle: '压差红线 0.420 MPa / 地下阀门室 0407',
    coordsLabel: '厂区北侧二号管道井 · 锅炉房外廊',
    acts: {
      ACT_I:
        '晚班交接刚签完字，锅炉房门口热气一冲出来就变成白雾，眼镜片直接糊严实了。今晚气温预报还要往下掉，总工叮嘱盯紧二号回水管。',
      ACT_II:
        '压力表指针稳不住，一直在红线上下晃。值班室收音机串了点杂音，我拿铝饭盒盖压在天线夹子上，人声倒清楚了些。外头冷却塔像在呼吸一样，一闷一响。',
      ACT_III:
        '夜里最硬的那阵冷过去了，锅炉压差回落到安全线内。早班的自行车铃铛在厂门口叮铃叮铃响了一串，大伙都把棉手套往车把上捂。',
    },
    archiveNote2006:
      '「红线是 0.420 MPa，不是 0.450。当年地下阀门室 0407 的手轮冻死，老郑拿大扳手硬撬，把手套都粘掉一层皮。」',
    clueCode: '0407',
    blueprintTitle: '二号回水管与地下阀门室 0407 管网剖面',
    blueprintDrawingNo: 'DWG-TH4-0407',
  },
  'NODE-03': {
    id: 'NODE-03',
    name: '西站天桥',
    subtitle: '跨线夜行视角',
    coordsLabel: '老西站货场南跨线桥 · 铁皮防风护栏',
    acts: {
      ACT_I:
        '天桥铁皮阶梯踩上去咚咚响，扶手上的冰壳摸着跟砂纸一样粗。底下刚过去一列空煤车，车厢连接处哐当哐当敲着铁轨，数到第四十节我就懒得数了。',
      ACT_II:
        '两点过十分，天桥上一个人影也没有。风从两侧铁丝网里挤进来，哨声似的呜呜叫。路灯电压好像低了点，发黄发暗，把护栏影子拉得歪歪扭扭。',
      ACT_III:
        '桥下头道岔刚搬完，绿灯切成了红灯。卖豆浆的老头推着三轮车上坡，车轮子在结冰的坡道上打滑，我下去帮着推了一把，换了杯热乎的豆浆。',
    },
    archiveNote2006:
      '「1999 年送小林去火车站就是从这桥上走的。他拎着那个掉漆的军绿帆布包，走两步回头看一眼热电厂的烟囱。」',
    blueprintTitle: '西站南跨线钢桁架立面与防风护栏草图',
    blueprintDrawingNo: 'DWG-WBR-003',
  },
  'NODE-04': {
    id: 'NODE-04',
    name: '煤建院宿舍三号楼',
    freq: 91.4,
    stationId: 'concrete-echo',
    subtitle: '1997.11.19 冻管事故 1119',
    coordsLabel: '三单元二楼北窗 · 铸铁暖气立管',
    acts: {
      ACT_I:
        '走廊声控灯有点接触不良，得使劲跺两脚才肯亮。各家门背后都挂着厚棉帘子，楼道里一股淡淡的酸菜缸和烤橘子皮味道。',
      ACT_II:
        '暖气片凌晨两点半又敲了三下，不知道是气堵还是楼上刚回屋的夜班师傅在放水。对面三楼最后一扇亮着的窗户刚才也熄了，整面灰墙彻底黑下来。',
      ACT_III:
        '楼下垃圾桶盖子被风掀翻，滚出老远。四楼那家早起的收音机隐约透出评书声音，窗玻璃角落的冰花已经厚得看不见外头电线了。',
    },
    archiveNote2006:
      '「11 月 19 号夜里那回冻管，三单元一楼漫了半尺深的水。第二天全楼男的都踩着胶鞋下楼铲冰，谁也没抱怨一句。」',
    clueCode: '1119',
    blueprintTitle: '三号楼三单元铸铁暖气立管与抢修点位',
    blueprintDrawingNo: 'DWG-CB3-1119',
  },
  'NODE-05': {
    id: 'NODE-05',
    name: '第三印刷厂',
    freq: 102.8,
    stationId: 'after-lights',
    subtitle: '备用垫片库号 4073',
    coordsLabel: '车间后排铅字架与领料窗 · 旧仓库',
    acts: {
      ACT_I:
        '印刷机早就停了，车间里还留着一层厚厚的煤油和旧纸味道。值班老头戴着套袖在账本上勾勾画画，台灯灯罩边沿烤得发黄卷边。',
      ACT_II:
        '刚才翻旧排班表，掉出来一张发脆的领料单，边角被红印泥蹭了一块。风从高窗缝里钻进来，把挂在墙上的去年挂历吹得啪啪翻页。',
      ACT_III:
        '库房铁门拉开时一声长长的吱嘎响。送纸的小货车倒车进来，排气管喷出的白烟把后门那盏红灯泡整个淹没了。',
    },
    archiveNote2006:
      '「4073 号盒子本来放的是印刷机衬垫，后来被厂里电工挪去装阀门耐油橡胶垫片。最后那两片一直压在最底格。」',
    clueCode: '4073',
    blueprintTitle: '旧库房后排货架与 4073 领料窗平面图',
    blueprintDrawingNo: 'DWG-PR3-4073',
  },
  'NODE-06': {
    id: 'NODE-06',
    name: '编组站',
    freq: 106.4,
    stationId: 'rail-signal',
    subtitle: '调车灯与慢车时刻',
    coordsLabel: '南货场三号调车驼峰 · 信号楼旁',
    acts: {
      ACT_I:
        '驼峰上方的探照灯一打开，雪花就跟无数飞蛾似的往光柱里撞。调车员挥着手里的红绿小信号灯，呼出的白气一秒钟就散进黑夜里。',
      ACT_II:
        '零四零七次慢车刚编组完，停在四股道上喘着气。蒸汽管线呲呲地漏着白雾，把钢轨旁边的积雪融出一小条湿漉漉的黑线。',
      ACT_III:
        '信号楼传出两声闷闷的汽笛，车轮慢慢轧过结霜的道岔。远处的工地塔吊还没动，整座城像一只刚刚翻了个身但还没睁眼的大猫。',
    },
    archiveNote2006:
      '「那时候去南方的硬座票总是在半夜发车，窗口冷得把手套摘下来写地址都发抖。」',
    blueprintTitle: '南货场三号调车驼峰与四股道岔布置图',
    blueprintDrawingNo: 'DWG-MYD-006',
  },
};

/** Maps each station channel to its corresponding core landmark node in the authoritative screenplay */
export const STATION_PRIMARY_NODE: Record<VisualizerMode, NodeId> = {
  'night-shift': 'NODE-01',
  'concrete-echo': 'NODE-04',
  'permafrost-met': 'NODE-02',
  'after-lights': 'NODE-05',
  'rail-signal': 'NODE-06',
  'number-station': 'NODE-01',
};

export interface LoreClueEntry {
  loreId: 'CLUE_VALVE' | 'CLUE_FREEZE' | 'CLUE_PRESSURE' | 'CLUE_GASKET' | 'CLUE_PANEL';
  clueId: ClueId;
  code: ClueCode;
  meaning: string;
  hiddenLocation: string;
  pulseDecodeHint: string;
  verifySentence: string;
  nodeId: NodeId;
  frequencyRef: number;
}

export const LORE_CLUES: LoreClueEntry[] = [
  {
    loreId: 'CLUE_VALVE',
    clueId: 'CLUE-01',
    code: '0407',
    meaning: '地下阀门室编号',
    hiddenLocation: 'NODE-02 蓝晒简图角标 / 03 CARDS 热电厂巡检卡',
    pulseDecodeHint: '··· ─ ─ ···  0407',
    verifySentence: '地下阀门室手轮位置已确认。',
    nodeId: 'NODE-02',
    frequencyRef: 96.2,
  },
  {
    loreId: 'CLUE_FREEZE',
    clueId: 'CLUE-02',
    code: '1119',
    meaning: '1997.11.19 冻管事故',
    hiddenLocation: 'NODE-04 旧档层批注 / 明信片背面涂改邮戳',
    pulseDecodeHint: '十一月十九 · 压裂',
    verifySentence: '1997 年冻管抢修日志已归档。',
    nodeId: 'NODE-04',
    frequencyRef: 91.4,
  },
  {
    loreId: 'CLUE_PRESSURE',
    clueId: 'CLUE-03',
    code: '0420',
    meaning: '压差红线 0.420 MPa',
    hiddenLocation: 'ACT II 气象曲线红圈点 / 节目卷宗热敏纸',
    pulseDecodeHint: '0.420 红线 勿越',
    verifySentence: '二号回水管压差阈值已核对。',
    nodeId: 'NODE-02',
    frequencyRef: 96.2,
  },
  {
    loreId: 'CLUE_GASKET',
    clueId: 'CLUE-04',
    code: '4073',
    meaning: '备用耐油垫片库号',
    hiddenLocation: 'NODE-05 印刷厂旧领料单 / 红铅笔批注',
    pulseDecodeHint: '库号 4073 底层',
    verifySentence: '备用耐油垫片位置已落实。',
    nodeId: 'NODE-05',
    frequencyRef: 102.8,
  },
  {
    loreId: 'CLUE_PANEL',
    clueId: 'CLUE-05',
    code: '0094',
    meaning: '楼顶电台预制板编号',
    hiddenLocation: '94.0 MHz 02:17 弱信号 + 0.5x 慢放解密',
    pulseDecodeHint: 'PANEL 0094 在线',
    verifySentence: '楼顶自动中继信标已对齐。',
    nodeId: 'NODE-01',
    frequencyRef: 94.0,
  },
];

export interface PencilAnnotation2006 {
  id: string;
  color: 'red' | 'blue';
  anchorLabel: string;
  anchorToken?: string;
  paragraphIndex: number; // -1 = header/date margin, 0..4 = letter paragraphs, 5 = bottom signature margin
  text: string;
}

/**
 * Authoritative Verbatim Epilogue Letter (1999 林建国原信 + 2006 郑守业红蓝铅笔补记)
 * Zero altered wording.
 */
export const VERBATIM_FINALE_LETTER = {
  envelopeStamp: 'PANEL 94 // 密封牛皮纸档案袋',
  envelopeSerial: '0407 · 1119 · 0420 · 4073 · 0094',
  layer1Title: '1999 年 11 月 23 日 · 学徒林建国（小林）未寄出原信（南方船厂）',
  salutation: '郑师傅：',
  paragraphs: [
    '南方这边十一月底还不用穿毛裤，厂里宿舍靠海，夜里风里全是咸腥味，跟我老家炉灰渣子的味儿完全不一样。',
    '我一直没敢给你正式写信，怕你嫌我字写得丑，也怕你骂我当年临走没把库房交接清楚。前两天夜里厂区停电，我靠在船台边上抽了半根烟，忽然想起 1997 年 11 月 19 号咱俩下 0407 地下阀门室那晚。那时候我真吓傻了，扳手都差点掉进水沟里，还是你一脚踩住管子叫我别慌。',
    '来南方之前，我偷偷帮你在 94 号预制板 顶上接了个小中继盒子，里面塞了盘我自己录的空带子和定时继电器，调在了 94.0 那个没人用的空档上。我想着，万一哪天我走远了，或者厂里真的停产了，你上大夜班闷得慌，拧过去还能听见点动静——哪怕就是点滋啦滋啦的风声也好。',
    '临走前我在第三印刷厂旧库房最底格 4073 号盒子里留了两片耐油垫片，拿油纸包好了。要是二号管线再冻，压差一过 0.420，你就先别硬扛着自己下井了，记得叫个年轻的搭把手。',
    '纸短，不扯别的了。天冷，夜班多添件衣裳。',
  ],
  signatureName: '林建国',
  signatureDate: '1999 年 11 月 23 日 夜',
  layer2Title: '2006 年 11 月 19 日 · 郑守业（老郑）红蓝铅笔补记层',
  annotations2006: [
    {
      id: 'ann-date',
      color: 'blue',
      anchorLabel: '蓝铅笔，压在开头日期旁',
      paragraphIndex: -1,
      text: '这信你到底没寄出去，2004 年厂子改制清柜子，才从你旧工具箱夹层里翻出来。',
    },
    {
      id: 'ann-0407',
      color: 'red',
      anchorLabel: '红铅笔，圈出 0407',
      anchorToken: '0407',
      paragraphIndex: 1,
      text: '那晚我也吓得够呛，手套冻粘在铁轮上不敢跟你说。后来再没那么冷过。',
    },
    {
      id: 'ann-940',
      color: 'red',
      anchorLabel: '红铅笔，划过 94.0',
      anchorToken: '94.0',
      paragraphIndex: 2,
      text: '我退休第三年才知道顶上那台机器还在自己转。每天凌晨两点十七分咔哒响一声，我听着心里踏实。',
    },
    {
      id: 'ann-4073',
      color: 'blue',
      anchorLabel: '蓝铅笔，标注 4073',
      anchorToken: '4073',
      paragraphIndex: 3,
      text: '垫片前年就用掉了，挺好使，严丝合缝。',
    },
    {
      id: 'ann-bottom',
      color: 'red',
      anchorLabel: '红铅笔，写在落款下方空白处',
      paragraphIndex: 5,
      text: '小林，前几年听说南方台风大，你屋里多备点干粮。楼顶那个盒子我今年秋天又换了块新电池，还能再转几年。你要是哪天路过西站天桥，往东抬头看一眼，红灯还亮着呢。',
    },
  ] as PencilAnnotation2006[],
};

export interface QslCardLore {
  id: string;
  code: string;
  issueNumber: string;
  postmarkDate: string;
  paperStyle: QslPaperStyle;
  paperStyleLabel: string;
  sinpo: string;
  location: string;
  nodeId: NodeId;
  frequencyRef: number;
  body: string;
  backPencilNote: string;
  archiveNote2006: string;
  clueCode?: ClueCode;
  clueStampLabel?: string;
}

export const QSL_CARDS_LORE: QslCardLore[] = [
  {
    id: 'pc-01',
    code: 'QSL-01',
    issueNumber: '01',
    postmarkDate: '2026-12-18',
    paperStyle: 'yellowed',
    paperStyleLabel: '泛黄旧卡纸',
    sinpo: 'SINPO 44343',
    location: '编组站 · 东侧站台',
    nodeId: 'NODE-06',
    frequencyRef: 106.4,
    body: '东侧站台三号灯又闪了一宿。风大得把检修单贴在玻璃上都不用按，顺手抄了今晚的电压表，明早交班前记得给老周带盒烟。',
    backPencilNote: '背面右下角用红笔轻写：二号道岔结冰，已洒盐。',
    archiveNote2006: '2006 补注：那时候去南方的硬座票总是在半夜发车，窗口冷得把手套摘下来写地址都发抖。',
    clueCode: '0407',
    clueStampLabel: '登记线索 0407',
  },
  {
    id: 'pc-02',
    code: 'QSL-02',
    issueNumber: '02',
    postmarkDate: '2006-11-19',
    paperStyle: 'kraft',
    paperStyleLabel: '灰牛皮纸',
    sinpo: 'SINPO 33232',
    location: '煤建院三号楼 · 锅炉房后门',
    nodeId: 'NODE-04',
    frequencyRef: 91.4,
    body: '锅炉房后门那只野猫今年冬天没来。我把昨晚没喝完的半碗牛奶放在暖气管旁边，早上去看，结了一层薄薄的奶皮子，原封未动。',
    backPencilNote: '旧日期戳底下隐约能认出被划改过的 1997-11-19。',
    archiveNote2006: '2006 补注：11 月 19 号夜里那回冻管，三单元一楼漫了半尺深的水。',
    clueCode: '1119',
    clueStampLabel: '登记线索 1119',
  },
  {
    id: 'pc-03',
    code: 'QSL-03',
    issueNumber: '03',
    postmarkDate: '2026-12-21',
    paperStyle: 'blueprint',
    paperStyleLabel: '蓝晒工程纸',
    sinpo: 'SINPO 45444',
    location: '四号热电厂北门 · 测风台',
    nodeId: 'NODE-02',
    frequencyRef: 96.2,
    body: '测风仪指针卡在西北方向半个多小时。零下十七度，手指头在铁皮外壳上碰一下就发麻，录下来的风声听起来像有人在远地方拉大锯。',
    backPencilNote: '蓝图角标备注：NODE-02 / 阀门压差上限 0.420 MPa。',
    archiveNote2006: '2006 补注：红线是 0.420 MPa，不是 0.450。当年地下阀门室 0407 的手轮冻死，手套粘掉一层皮。',
    clueCode: '0420',
    clueStampLabel: '登记线索 0420',
  },
  {
    id: 'pc-04',
    code: 'QSL-04',
    issueNumber: '04',
    postmarkDate: '2026-12-23',
    paperStyle: 'yellowed',
    paperStyleLabel: '泛黄旧卡纸',
    sinpo: 'SINPO 44434',
    location: '西站天桥 · 末班电车站房',
    nodeId: 'NODE-03',
    frequencyRef: 88.6,
    body: '末班电车收车后，司机在站房烤炉上热了两块烤白薯。皮全焦了，里头烫手，两个人都没怎么说话，就听着收音机里的电流声。',
    backPencilNote: '背面粘着一小段发黄透明胶带，压着半个火车票角。',
    archiveNote2006: '2006 补注：1999 年送小林去火车站就是从这桥上走的，走两步回头看一眼热电厂烟囱。',
  },
  {
    id: 'pc-05',
    code: 'QSL-05',
    issueNumber: '05',
    postmarkDate: '1999-11-24',
    paperStyle: 'kraft',
    paperStyleLabel: '灰牛皮纸',
    sinpo: 'SINPO 22122',
    location: '第三印刷厂 · 夜班裁纸间',
    nodeId: 'NODE-05',
    frequencyRef: 102.8,
    body: '印刷厂夜班裁纸机坏了，堆了半屋子没切开的灰卡纸。大家凑一块抽烟等电工，有人说南方现在还穿单衬衫，谁也不太信。',
    backPencilNote: '边角手写：领料窗最底格 4073。',
    archiveNote2006: '2006 补注：4073 号盒子压在最底格，那两片耐油橡胶垫片前年已经换上了。',
    clueCode: '4073',
    clueStampLabel: '登记线索 4073',
  },
  {
    id: 'pc-06',
    code: 'QSL-06',
    issueNumber: '06',
    postmarkDate: '2026-12-24',
    paperStyle: 'yellowed',
    paperStyleLabel: '泛黄旧卡纸',
    sinpo: 'SINPO 55455',
    location: 'Panel 94 塔台 · 楼顶预制板',
    nodeId: 'NODE-01',
    frequencyRef: 94.0,
    body: '凌晨两点十七分，窗外什么声音都没有，调频拧到 94.0 附近突然听到几声很轻的敲击。数了一遍，不像坏了，倒像是有人在对表。',
    backPencilNote: '背面空白处只盖着一枚清晰的圆戳：PANEL 0094。',
    archiveNote2006: '2006 补注：小林走之前把备用中继线压在九十四号预制板墙皮里头，每天两点十七咔哒响一声。',
    clueCode: '0094',
    clueStampLabel: '登记线索 0094',
  },
];

export interface DutyLogEntry {
  id: string;
  dateStr: string;
  actId: ActId;
  weather: WeatherSeed;
  mainStationFreq: number;
  mainStationName: string;
  stampCode: string;
}

export interface AudioMixPreset {
  stationVol: number;
  staticVol: number;
  outdoorVol: number;
}

export const DEFAULT_AUDIO_MIX: AudioMixPreset = {
  stationVol: 0.78,
  staticVol: 0.42,
  outdoorVol: 0.36,
};
