export type ClueId = 'CLUE-01' | 'CLUE-02' | 'CLUE-03' | 'CLUE-04' | 'CLUE-05';

export interface ClueDefinition {
  id: ClueId;
  code: string;
  shortLabel: string;
  title: string;
  decodedSentence: string;
  locationLabel: string;
  nodeId: string;
  postcardId: string;
  frequencyRef: number;
  hint: string;
  /** Pin coordinates on the Archive Red-Thread Clue Board (0..100 SVG space) */
  boardPos: { x: number; y: number };
}

export const CLUES: ClueDefinition[] = [
  {
    id: 'CLUE-01',
    code: '0407',
    shortLabel: '七号暗阀',
    title: 'CLUE-01 · 0407',
    decodedSentence: '04-07 不是邮编，是那间“官方账面上已爆破”的七号辅机暗阀间。',
    locationLabel: '四号热电厂北门 · PC-01',
    nodeId: 'NODE-02',
    postcardId: 'pc-01',
    frequencyRef: 88.6,
    hint: '在 88.6「霜降夜班」文稿抽屉中滑动擦拭涂黑行，或翻看 PC-01 明信片背面的铅笔涂改邮编。',
    boardPos: { x: 18, y: 26 },
  },
  {
    id: 'CLUE-02',
    code: '1119',
    shortLabel: '冻夜事故',
    title: 'CLUE-02 · 1119',
    decodedSentence: '1997 年 11 月 19 日，干管初裂的冻夜。为了保住全院分房与冬暖指标，那夜的事没人签字上报。',
    locationLabel: '煤建院 3 栋 · PC-03',
    nodeId: 'NODE-04',
    postcardId: 'pc-03',
    frequencyRef: 102.8,
    hint: '切至「02:00 深冻」打开 102.8「熄灯之后」查阅深夜电话热线实录，或点检 PC-03 邮戳日期暗记。',
    boardPos: { x: 52, y: 18 },
  },
  {
    id: 'CLUE-03',
    code: '0420',
    shortLabel: '压差红线',
    title: 'CLUE-03 · 0420',
    decodedSentence: '0.420 MPa：老水泥楔子补丁能抗住干冻而不崩裂的最后压差红线。',
    locationLabel: '第三印刷厂 · PC-04',
    nodeId: 'NODE-05',
    postcardId: 'pc-04',
    frequencyRef: 96.2,
    hint: '在「02:00 深冻」擦拭 96.2「冻土气象」涂黑压差表、复温 PC-04 盲压凹痕，或将 GRID 准星拖至地下主管中点。',
    boardPos: { x: 24, y: 74 },
  },
  {
    id: 'CLUE-04',
    code: '4073',
    shortLabel: '备用垫片',
    title: 'CLUE-04 · 4073',
    decodedSentence: '滞留在断头轨上的 C64-4073 煤车不是鬼车，是当年拆换下来、用来救急的备用垫片与炉条仓。',
    locationLabel: '西站天桥 & 编组站 · PC-02/05',
    nodeId: 'NODE-06',
    postcardId: 'pc-05',
    frequencyRef: 106.4,
    hint: '在「02:00 深冻」查阅 106.4「铁道信号」断头线点检记录，或拼合 PC-02 与 PC-05 背面的车号钢印。',
    boardPos: { x: 82, y: 72 },
  },
  {
    id: 'CLUE-05',
    code: '0094',
    shortLabel: '灰墙信盒',
    title: 'CLUE-05 · 0094',
    decodedSentence: '“94”不是绝密代号，是 1994 年立在楼顶、磕缺一角、唯一能把短波反射出城的灰墙预制板。',
    locationLabel: 'PANEL 94 塔台 · PC-06',
    nodeId: 'NODE-01',
    postcardId: 'pc-06',
    frequencyRef: 94.0,
    hint: '在 GRID 点击 NODE-01 塔台敲击西山墙松砖、切至「04:40 破晓前」听 91.4 倒带暗码，或查看 PC-06 背面缺口注记。',
    boardPos: { x: 54, y: 50 },
  },
];

/** Logical red-thread edges linking the watchman conspiracy web on the Clue Board */
export const CLUE_EDGES: Array<[ClueId, ClueId]> = [
  ['CLUE-01', 'CLUE-02'],
  ['CLUE-01', 'CLUE-03'],
  ['CLUE-02', 'CLUE-05'],
  ['CLUE-03', 'CLUE-05'],
  ['CLUE-03', 'CLUE-04'],
  ['CLUE-04', 'CLUE-05'],
];

export const CLUE_BY_ID: Record<ClueId, ClueDefinition> = CLUES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<ClueId, ClueDefinition>
);
