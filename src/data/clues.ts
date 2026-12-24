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
    shortLabel: '地下阀门室',
    title: 'CLUE-01 · 0407',
    decodedSentence: '地下阀门室手轮位置已确认。',
    locationLabel: 'NODE-02 四号热电厂北门 · QSL-01',
    nodeId: 'NODE-02',
    postcardId: 'pc-01',
    frequencyRef: 96.2,
    hint: '在 02 GRID 展开 NODE-02 蓝晒简图点击角标 0407，或在 03 明信片翻转 QSL-01 登记线索。',
    boardPos: { x: 18, y: 26 },
  },
  {
    id: 'CLUE-02',
    code: '1119',
    shortLabel: '冻管事故',
    title: 'CLUE-02 · 1119',
    decodedSentence: '1997 年冻管抢修日志已归档。',
    locationLabel: 'NODE-04 煤建院宿舍三号楼 · QSL-02',
    nodeId: 'NODE-04',
    postcardId: 'pc-02',
    frequencyRef: 91.4,
    hint: '切至「旧档回放」查看 NODE-04 蓝晒批注，或翻转 QSL-02 核验旧日期戳 1997-11-19。',
    boardPos: { x: 52, y: 18 },
  },
  {
    id: 'CLUE-03',
    code: '0420',
    shortLabel: '压差红线',
    title: 'CLUE-03 · 0420',
    decodedSentence: '二号回水管压差阈值已核对。',
    locationLabel: 'ACT II 压差曲线 · QSL-03',
    nodeId: 'NODE-02',
    postcardId: 'pc-03',
    frequencyRef: 96.2,
    hint: '在 ACT II · 02:00 打开节目卷宗热敏纸点击压差红圈 0.420 MPa，或查验蓝晒卡 QSL-03。',
    boardPos: { x: 24, y: 74 },
  },
  {
    id: 'CLUE-04',
    code: '4073',
    shortLabel: '备用垫片库',
    title: 'CLUE-04 · 4073',
    decodedSentence: '备用耐油垫片位置已落实。',
    locationLabel: 'NODE-05 第三印刷厂 · QSL-05',
    nodeId: 'NODE-05',
    postcardId: 'pc-05',
    frequencyRef: 102.8,
    hint: '在 02 GRID 查看 NODE-05 第三印刷厂蓝晒领料窗，或翻转 QSL-05 核验边角 4073。',
    boardPos: { x: 82, y: 72 },
  },
  {
    id: 'CLUE-05',
    code: '0094',
    shortLabel: '预制板中继',
    title: 'CLUE-05 · 0094',
    decodedSentence: '楼顶自动中继信标已对齐。',
    locationLabel: '94.0 MHz 02:17 弱信号 · QSL-06',
    nodeId: 'NODE-01',
    postcardId: 'pc-06',
    frequencyRef: 94.0,
    hint: '手动拧至 94.0 MHz 并收窄 BW/NR 滤波解译，或在 04 录存箱用 0.5x 慢放截获的 94.0 磁带。',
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
