import { VisualizerMode } from './stations';

export interface CityNode {
  id: 'NODE-01' | 'NODE-02' | 'NODE-03' | 'NODE-04' | 'NODE-05' | 'NODE-06';
  code: string;
  nameZh: string;
  subtitle: string;
  coords: string;
  elevation: string;
  primaryFreq: number;
  secondaryFreq?: number;
  stationId: VisualizerMode;
  freqNote: string;
  physicalState: string;
  ambientSound: string;
  artifactDetail: string;
  postcardId: string;
  postcardTitle: string;
  /** Normalized map coordinates (0..1) on the City Grid Canvas */
  mapPos: { x: number; y: number };
  /** Optional clue unlocked directly by inspecting this node */
  directClueId?: 'CLUE-05';
  directCluePrompt?: string;
  /** Special audio texture emitted when listener gets close */
  proximityEffect?: 'thermal-hum' | 'rail-relay' | 'echo-dip' | 'tower-static';
}

export const CITY_NODES: CityNode[] = [
  {
    id: 'NODE-01',
    code: 'NODE-01',
    nameZh: 'PANEL 94 塔台',
    subtitle: '红星路预制板 19 号顶层',
    coords: '44°12\'08"N, 125°18\'41"E',
    elevation: '顶棚高 24.6 m（六层砖混板楼加建水箱间）',
    primaryFreq: 94.0,
    secondaryFreq: 88.6,
    stationId: 'number-station',
    freqNote: '94.0 MHz（短波发射源，近场强干扰）/ 88.6 MHz（转发天线）',
    physicalState:
      '1994 年立秋前吊装西山墙时，第 94 号预制板右下角磕掉巴掌大一块，水泥标号偏低，淋过几场酸雨后表面泛出均匀的冷灰碱霜。楼顶水箱间改成了四平米的简易播音棚，窗缝糊着透明厚塑料膜，西风一起，塑料膜就像绷紧的猪皮鼓啪啪拍打木框。',
    ambientSound:
      '天线拉索在铁环上的高频干涩摩擦声 + 桌面老式交流电风扇轴承缺油的轻哼（冬夜拔了插头，只剩旧电容通电的微弱底嗡）。',
    artifactDetail:
      '水泥窗台上放着一只摔扁了嘴的搪瓷缸，底圈沉着发黑的茉莉花茶梗；调音台右下方松了一颗螺丝，垫着折成四层的旧车票；西山墙内侧离地 1.1 米处有一块松动的砖头，指节敲上去比旁边的闷半度。',
    postcardId: 'pc-06',
    postcardTitle: 'PC-06《顶楼水箱间》',
    mapPos: { x: 0.48, y: 0.44 },
    directClueId: 'CLUE-05',
    directCluePrompt: '敲击西山墙内侧 1.1m 松动灰砖',
    proximityEffect: 'tower-static',
  },
  {
    id: 'NODE-02',
    code: 'NODE-02',
    nameZh: '四号热电厂北门',
    subtitle: '含七号辅机车间封墙',
    coords: '44°13\'02"N, 125°17\'55"E',
    elevation: '冷却塔高 78.0 m',
    primaryFreq: 88.6,
    stationId: 'night-shift',
    freqNote: '88.6 MHz（满格）｜ 靠近时叠加 50 Hz 工业低频变压器震颤',
    physicalState:
      '北门传达室的黑铁皮炉子上永远温着半壶水，门卫早换成外包的年轻保安，刷卡机总在零下十五度后反应迟钝，得用袖口哈一口热气再贴磁条。顺着厂墙往西走两百米是七号辅机车间旧址，官方图纸上标着“1998 年已爆破拆除”，实际上那面红砖封墙后面还包着一段直径 300 毫米的备用回水支管。',
    ambientSound:
      '远端汽轮机持续的低沉吞咽声 + 大片白雾撞上铁丝网凝成冰溜子、偶有折断砸在冻煤渣上的清脆“咔哒”。',
    artifactDetail:
      '门房玻璃下压着一张边角起毛的《冬季供暖压差警戒线》油印纸，红钢笔圈出的 0.42 已经晒退成浅粉；墙根排水沟口常年冒着一丝灰白热汽，化开的雪水在沟沿结出两厘米厚的脏冰壳。',
    postcardId: 'pc-01',
    postcardTitle: 'PC-01《四号热电厂北门》',
    mapPos: { x: 0.23, y: 0.23 },
    proximityEffect: 'thermal-hum',
  },
  {
    id: 'NODE-03',
    code: 'NODE-03',
    nameZh: '西站人行天桥',
    subtitle: '跨八股道老钢桁架天桥',
    coords: '44°11\'45"N, 125°19\'22"E',
    elevation: '桥面距轨顶 7.2 m',
    primaryFreq: 91.4,
    stationId: 'concrete-echo',
    freqNote: '91.4 MHz（反射混响最重）｜ 列车过桥底时出现 4 秒宽频掉音',
    physicalState:
      '跨过八条电气化货车股道的老钢桁架天桥，脚踏板是冲压花纹铁板，积雪被夜班工人的防滑劳保鞋踩成黑灰色冰棱。扶手上的墨绿油漆一年起一层皮，寒夜里千万别拿没戴手套的湿掌心直接攥。东头楼梯拐角有一排坏掉两只镇流器的日光灯管，灯管两头泛黑，间歇性发出一阵类似蚊子撞玻璃的电流轻响。',
    ambientSound:
      '脚下机车柴油机怠速的“突突”回震 + 桥上横风刮过铆钉缝隙拉出的低音口哨。',
    artifactDetail:
      '桥中段第 4 根立柱的油漆剥落处，有人拿白粉笔写过日期 11.19，几年过去几乎被锈水吃平；栏杆最底下的槽缝里卡着半张褪色的蓝白行李托运存根，撕口正好切断了最后一位车号。',
    postcardId: 'pc-02',
    postcardTitle: 'PC-02《西站人行天桥》',
    mapPos: { x: 0.68, y: 0.54 },
    proximityEffect: 'echo-dip',
  },
  {
    id: 'NODE-04',
    code: 'NODE-04',
    nameZh: '煤建院 3 栋',
    subtitle: '二单元值班室与锅炉间',
    coords: '44°12\'19"N, 125°19\'04"E',
    elevation: '地上五层，地下半层泵房',
    primaryFreq: 102.8,
    stationId: 'after-lights',
    freqNote: '102.8 MHz（满格）｜ 管道水锤敲击时伴随轻微音频抖动',
    physicalState:
      '八十年代单位分房的红砖宿舍，楼道灯泡永远只亮三层和五层，声控开关坏了，得拿钥匙串用力拍铁防盗门才肯亮二十秒。一楼楼梯底下圈出个六平米的煤建老值班室，门框上挂着一块褪色的“请随手带门”铁牌，其实合页早歪了，得往上一提才能扣进锁舌。地下半层是二次加压泵房，常年一股湿铁锈和隔夜白醋混在一起的陈味。',
    ambientSound:
      '铸铁暖气片放气阀隔半分钟“嗒”一声滴进洋铁皮桶 + 隔壁楼道电视机开得很大声却只剩隔墙漏出的低音闷响。',
    artifactDetail:
      '老郑的桌子上永远摆着一瓶廉价铝盖高度酒、一把用废电线捆着柄的钳子，和一个掉漆的红双喜铝饭盒，打开有时还剩半块凝固出白油的酸菜粉条。墙上挂历停在 1997 年那一本没有撕，只在 11 月 19 日的方格里用红铅笔戳了个破洞。',
    postcardId: 'pc-03',
    postcardTitle: 'PC-03《煤建院 3 栋》',
    mapPos: { x: 0.62, y: 0.28 },
  },
  {
    id: 'NODE-05',
    code: 'NODE-05',
    nameZh: '第三印刷厂',
    subtitle: '旧排字间与废纸库',
    coords: '44°11\'58"N, 125°18\'12"E',
    elevation: '锯齿形北向天窗车间',
    primaryFreq: 96.2,
    stationId: 'permafrost-met',
    freqNote: '96.2 MHz（清晰）｜ 高压电弧感轻微爆豆声',
    physicalState:
      '红砖拱窗的旧厂房，现在一半租出去当汽配仓库，里侧靠北的排字间一直没清走。两排发黑的木制字架斜歪着，上面还剩不少零散的 5 号铅字，落满半指厚的灰，凑近还能闻到一股淡淡的陈年煤油、松香与霉潮纸浆气味。厂门外那棵老杨树掉光了叶子，树杈上挂着半截风吹破的蛇皮袋，夜里看去像一只没收净的翅膀。',
    ambientSound:
      '旧天窗一块裂纹玻璃在北风里均匀颤抖 + 隔壁汽修铺大铁卷帘门偶尔被风鼓起的空旷“咚、咚”回声。',
    artifactDetail:
      '废纸库门口堆着几捆发黄的旧报纸底样，其中一张边角裁下来的白纸条，反面隐约能摸到盲压出来的四个凹陷铅字痕，没有沾油墨；木字架最底格藏着一只生锈的圆饼干铁盒，里面放着几根缠着黑电工胶布的旧保险丝。',
    postcardId: 'pc-04',
    postcardTitle: 'PC-04《第三印刷厂》',
    mapPos: { x: 0.28, y: 0.66 },
  },
  {
    id: 'NODE-06',
    code: 'NODE-06',
    nameZh: '货运编组站',
    subtitle: '四股道与 K-7 扳道房',
    coords: '44°11\'12"N, 125°20\'05"E',
    elevation: '尽头线坡度 1.2‰',
    primaryFreq: 106.4,
    stationId: 'rail-signal',
    freqNote: '106.4 MHz（满格）｜ 信号灯继电器切换声同步落入音频底轨',
    physicalState:
      '城市东南角开阔到发冷的碎石货场，八盏高杆钠灯坏了两盏，剩下的把雪地照出病态的焦橘色。老 K-7 扳道房是一间只有三米宽的灰砖小屋，炉烟筒从铁皮窗板斜伸出去，烟口周围熏出一圈黑扇形。从四股道再往西分出一条生锈的断头支线，轨面早被煤粉和荒草根吃住，尽头趴着一节没有编号头漆、却还能在侧梁刮出钢印 C64-4073 的旧敞车，车厢底板积着厚雪，帆布篷早烂成了布条。',
    ambientSound:
      '铁轨在冷缩时偶尔蹦出的一声远距离“当——”脆响 + 信号继电器规律的“咔嗒、咔嗒” + 远方调车机风笛拉出半截沙哑尾音。',
    artifactDetail:
      '扳道房门后挂着一件厚重到发硬的羊皮大衣，右袖口烫焦了一个指头大的黑圆洞；墙角小铁柜底层的草纸里包着六片全新的紫铜法兰垫片，表面涂了厚黄油防锈，油面已经冻得发白。',
    postcardId: 'pc-05',
    postcardTitle: 'PC-05《货运编组站》',
    mapPos: { x: 0.80, y: 0.78 },
    proximityEffect: 'rail-relay',
  },
];

/**
 * Secret underground heating pipe anomaly between NODE-02 (Thermal Plant) and NODE-04 (Coal Yard).
 * Dragging the GRID listener crosshair here triggers a subtle pressure-line hum & unlocks CLUE-03.
 */
export const PIPE_ANOMALY_POINT = {
  x: (0.23 + 0.62) / 2,
  y: (0.23 + 0.28) / 2,
  radius: 0.085,
  label: '地下供暖主管 · 0.420 MPa 监测井',
  coords: '44°12\'41"N, 125°18\'30"E',
};

export interface SpatialReceptionReport {
  /** Station ID -> spatial strength 0.35..1.0 based on listener proximity */
  stationStrengths: Record<VisualizerMode, number>;
  /** 0..1 intensity of 50Hz thermal plant industrial low hum */
  thermalHum: number;
  /** Nearest city landmark to the listener crosshair */
  nearestNode: CityNode;
  nearestDistance: number;
  /** True when crosshair hovers over the underground heating pipe midpoint */
  overPipeAnomaly: boolean;
}

export function computeSpatialReception(pos: { x: number; y: number }): SpatialReceptionReport {
  const stationStrengths: Record<VisualizerMode, number> = {
    'night-shift': 0.55,
    'concrete-echo': 0.55,
    'permafrost-met': 0.55,
    'after-lights': 0.55,
    'rail-signal': 0.55,
    'number-station': 0.5,
  };

  let nearestNode = CITY_NODES[0];
  let nearestDistance = Infinity;
  let thermalHum = 0;

  for (const node of CITY_NODES) {
    const dx = pos.x - node.mapPos.x;
    const dy = pos.y - node.mapPos.y;
    const dist = Math.hypot(dx, dy);

    if (dist < nearestDistance) {
      nearestDistance = dist;
      nearestNode = node;
    }

    // Smooth inverse-distance field: 1.0 right at landmark, gently decays to 0.38 across the city
    const strength = Math.max(0.38, Math.min(1, 1.04 - dist * 0.92));
    stationStrengths[node.stationId] = Number(strength.toFixed(2));

    if (node.id === 'NODE-02') {
      thermalHum = Math.max(0, Math.min(1, 1 - dist / 0.32));
    }
  }

  // PANEL 94 tower also relays 88.6 MHz weakly
  const towerDist = Math.hypot(pos.x - CITY_NODES[0].mapPos.x, pos.y - CITY_NODES[0].mapPos.y);
  if (towerDist < 0.22) {
    stationStrengths['night-shift'] = Math.max(stationStrengths['night-shift'], 0.84);
  }

  const pipeDist = Math.hypot(pos.x - PIPE_ANOMALY_POINT.x, pos.y - PIPE_ANOMALY_POINT.y);
  const overPipeAnomaly = pipeDist <= PIPE_ANOMALY_POINT.radius;
  if (overPipeAnomaly) {
    thermalHum = Math.max(thermalHum, 0.72);
  }

  return {
    stationStrengths,
    thermalHum: Number(thermalHum.toFixed(2)),
    nearestNode,
    nearestDistance: Number(nearestDistance.toFixed(3)),
    overPipeAnomaly,
  };
}
