export type PosterArchetype =
  | 'grid-radar'
  | 'halftone-blocks'
  | 'diagonal-strata'
  | 'concentric-stamp'
  | 'barcode-monolith'
  | 'coordinate-cross';

export interface Postcard {
  id: string;
  issueNumber: string;
  districtCode: string;
  location: string;
  coords: string;
  frequencyRef: number;
  dateStamp: string;
  archetype: PosterArchetype;
  headlineEn: string;
  subline: string;
  letter: string[];
  signOff: string;
  seed: number;
}

export const POSTCARDS: Postcard[] = [
  {
    id: 'pc-01',
    issueNumber: '01',
    districtCode: 'NORTH-04',
    location: '四号热电厂北门',
    coords: '41.804°N · 123.431°E',
    frequencyRef: 88.6,
    dateStamp: '1998.11.24 / 01:40',
    archetype: 'halftone-blocks',
    headlineEn: 'THERMAL PLANT N-GATE',
    subline: '三号塔下风口 · 煤灰与湿雪',
    letter: [
      '夜班刚交完表，推着车过北门铁路岔道，栏杆没降，但远处信号灯一直亮着橘红。',
      '保安亭炉子上的铝壶开了，盖子顶得当当响。老赵隔着结冰的小窗递出来半个烤馒头片，焦边有点苦，就着冷风咽下去，胃里总算沉了底。',
      '刚才在车把上别了台小收音机，拧到 88.6 的时候，热电厂的高压线滋滋响了两秒，接着就听见你们播那段末班车。',
    ],
    signOff: '汽机车间夜班 · 留于值班室铁皮柜',
    seed: 104,
  },
  {
    id: 'pc-02',
    issueNumber: '02',
    districtCode: 'WEST-BR',
    location: '西站人行天桥',
    coords: '41.792°N · 123.389°E',
    frequencyRef: 96.2,
    dateStamp: '1999.01.08 / 02:15',
    archetype: 'diagonal-strata',
    headlineEn: 'WEST OVERPASS',
    subline: '铁皮防滑踏板 · 冻雾能见度 90m',
    letter: [
      '下完中雪之后，天桥的防滑铁板全被踩成了黑亮的冰壳，走一步得抓紧冻得粘手的钢管扶手。',
      '底下编组站有一列空煤车正慢慢往北退，车钩撞在一起的闷响顺着钢架一直震到鞋底。站在桥中间停了三分钟，耳朵里全是风穿过广告铁架子的哨声。',
      '口袋里两张硬座车票已经揉软了，天亮前这班慢车要是晚点，我就去站前小卖部再买一杯热豆浆。',
    ],
    signOff: '候车室三排靠暖气座 · 匿名',
    seed: 219,
  },
  {
    id: 'pc-03',
    issueNumber: '03',
    districtCode: 'COAL-B3',
    location: '煤建院 3 栋',
    coords: '41.811°N · 123.412°E',
    frequencyRef: 102.8,
    dateStamp: '1999.12.19 / 03:05',
    archetype: 'grid-radar',
    headlineEn: 'COAL YARD BLK.03',
    subline: '六层预制板 · 单元门磁锁失灵',
    letter: [
      '三栋二单元的楼道灯坏了半个月，上楼得靠手机屏幕那点发灰的亮光照着台阶。',
      '四楼拐角放着一坛腌酸菜的陶缸，压石上落了一层白墙皮。我掏钥匙的时候听见五楼谁家暖气正在放气，嘶嘶的水声拖得很长，随后屋里响起一声很轻的咳嗽。',
      '把旧磁带壳垫在桌脚底下，桌子终于不晃了。今晚 102.8 很清楚，一点杂音都没有。',
    ],
    signOff: '302 室窗台 · 凌晨三点写',
    seed: 337,
  },
  {
    id: 'pc-04',
    issueNumber: '04',
    districtCode: 'COLD-E7',
    location: '红星冷库东墙',
    coords: '41.778°N · 123.458°E',
    frequencyRef: 91.4,
    dateStamp: '2000.01.29 / 00:52',
    archetype: 'concentric-stamp',
    headlineEn: 'RED STAR COLD STORAGE',
    subline: '氨压机低频轰鸣 · 卸货台白霜',
    letter: [
      '冷库东墙外头那排压缩机从来不停，站近了说话得扯着嗓子，走远两百米反倒只剩一层让人犯困的底噪。',
      '刚帮着卸完一车冻带鱼，帆布手套浸了冰水，摘下来立在墙根都能自己站住。司机把驾驶室暖风开到最大，我们在仪表盘微弱的橘光里分完了一盒已经受潮的饼干。',
      '你们 91.4 放的那段地下通道低音，听起来比冷库机房温柔一点。',
    ],
    signOff: '二号卸货月台 · 临工小周',
    seed: 451,
  },
  {
    id: 'pc-05',
    issueNumber: '05',
    districtCode: 'MILL-WT',
    location: '第三棉纺厂水塔',
    coords: '41.823°N · 123.401°E',
    frequencyRef: 96.2,
    dateStamp: '1998.12.30 / 04:12',
    archetype: 'barcode-monolith',
    headlineEn: 'COTTON MILL TOWER',
    subline: '红砖水塔 28m · 停产后的风哨',
    letter: [
      '棉纺厂停产第三年，水塔顶上的航空障碍灯早就灭了，只有西北风刮进破掉的木百叶时，整座砖塔才像一只空瓶子一样低声呜咽。',
      '院子里的老榆树枝全挂着白霜，值班室只留了一个退休老电工看着配电柜。他在铁皮火炉上烤了两片橘子皮，整个空荡荡的厂前区都能闻见一点微苦的焦香。',
      '四点过十分，天边还是铁青的，但水塔东面已经能看出一点灰白的轮廓。',
    ],
    signOff: '厂前区传达室 · 借用圆珠笔',
    seed: 562,
  },
  {
    id: 'pc-06',
    issueNumber: '06',
    districtCode: 'RAIL-02',
    location: '铁路货场二道口',
    coords: '41.785°N · 123.374°E',
    frequencyRef: 88.6,
    dateStamp: '2000.02.11 / 02:48',
    archetype: 'coordinate-cross',
    headlineEn: 'FREIGHT CROSSING 02',
    subline: '手摇道口栏木 · 铃声与橘灯',
    letter: [
      '两列拉钢坯的闷罐车一前一后过了二道口，摇起栏杆的时候，我手背已经冻红了一片。',
      '道口小屋的桌上摊着一碗放凉的挂面，上面飘着两片白菜帮子。等道口铃声彻底停下来，四下安静得吓人，连雪落在铁皮屋顶上的沙沙声都听得一清二楚。',
      '如果明天夜里还下雪，我把收音机架在窗台上，天线扯到门框铁钉上，信号应该能满格。',
    ],
    signOff: '二道口看守棚 · 02:48 记',
    seed: 678,
  },
];
