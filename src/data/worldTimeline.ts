import { VisualizerMode } from './stations';
import { ClueId } from './clues';

export type WorldActId = 'act1' | 'act2' | 'act3';
export type ClockMode = 'auto' | WorldActId;

export interface DutyLogEntry {
  time: string;
  operator: string;
  badge: string;
  content: string;
}

export interface HotlineTurn {
  speaker: string;
  role: 'host' | 'caller';
  stageNote?: string;
  text: string;
}

export interface RedactedSegment {
  id: string;
  clueId: ClueId;
  label: string;
  coverHint: string;
  revealedText: string;
}

export interface StationActDispatch {
  compactTelemetry: string;
  monologues: string[];
  dutyLog: DutyLogEntry;
  hotline?: {
    title: string;
    lineCode: string;
    unlockClueId?: ClueId;
    turns: HotlineTurn[];
  };
  redacted?: RedactedSegment;
}

export interface TelemetryPoint {
  hourLabel: string;
  tempC: number;
  pressureMpa: number;
}

export interface WorldActConfig {
  id: WorldActId;
  actCode: string;
  timeLabel: string;
  titleZh: string;
  subtitle: string;
  baseHour: number;
  baseMinute: number;
  /** Visual environment parameters read by RadioVisualizer Canvas */
  tempC: number;
  windKmh: number;
  pressureMpa: number;
  litRatio: number;
  snowDensity: number;
  skyMode: 'amber-dusk' | 'deep-freeze' | 'pre-dawn';
  /** Index on NIGHT_TELEMETRY_CURVE */
  curveIndex: number;
  weatherSummary: string;
  dispatches: Record<VisualizerMode, StationActDispatch>;
}

/** Shared 23:00–05:00 hourly temperature & main heating pipe delta-P curve */
export const NIGHT_TELEMETRY_CURVE: TelemetryPoint[] = [
  { hourLabel: '23:00', tempC: -10.4, pressureMpa: 0.485 },
  { hourLabel: '00:00', tempC: -12.1, pressureMpa: 0.468 },
  { hourLabel: '01:00', tempC: -14.6, pressureMpa: 0.445 },
  { hourLabel: '02:00', tempC: -16.8, pressureMpa: 0.422 },
  { hourLabel: '03:00', tempC: -17.2, pressureMpa: 0.424 },
  { hourLabel: '04:40', tempC: -14.1, pressureMpa: 0.451 },
];

export const PRESSURE_DANGER_LINE = 0.42;

export const WORLD_ACTS: Record<WorldActId, WorldActConfig> = {
  act1: {
    id: 'act1',
    actCode: 'ACT I',
    timeLabel: '23:00',
    titleZh: '落闸',
    subtitle: '交接班 · 门栓响 · 城还在喘气',
    baseHour: 23,
    baseMinute: 0,
    tempC: -10.4,
    windKmh: 14,
    pressureMpa: 0.485,
    litRatio: 0.22,
    snowDensity: 0.45,
    skyMode: 'amber-dusk',
    curveIndex: 0,
    weatherSummary: '气温 -10.4°C · 西北风 14 km/h · 主干管压差 0.485 MPa · 零星干燥斜雪',
    dispatches: {
      'night-shift': {
        compactTelemetry: '-10.4°C / 0.485 MPa',
        monologues: [
          '十一点整，北门刚落了铁闸。刚接班的保安小刘把电暖炉踢到了门板边，屋里一股烤焦胶鞋底的味儿。',
          '干管压差现在 0.485，听着挺宽裕，可气象台刚把后半夜的低温又往下改了两度。',
          '别等铁管子叫唤再想起去楼道里放气——去的时候记得拿个深点的盆，锈水溅到瓷砖上擦不掉。',
          '四号热电厂换班的哨声刚落，冷却塔排出的白汽在钠灯光里像一层拧不干的旧棉絮。',
        ],
        dutyLog: {
          time: '23:04',
          operator: '北门传达室 · 值班交接簿',
          badge: 'SHIFT-A',
          content:
            '主干管回水压差 0.485 MPa，三号塔白雾向西南下沉。零点后降温幅度扩大，夜班巡检路线照旧绕开西侧老封墙。',
        },
        redacted: {
          id: 'red-01',
          clueId: 'CLUE-01',
          label: '涂黑值班行 · 七号间备注',
          coverHint: '手指滑动擦拭碳粉涂黑层',
          revealedText:
            '西墙旧砖缝晚上别用手电照——那面红砖留着半只手宽的检修口，直通官方账面已爆破的 04 厂 07 辅机间（0407）。',
        },
      },
      'concrete-echo': {
        compactTelemetry: '-10.4°C / 磁带 B-14',
        monologues: [
          '从西站天桥往下数，第四股道停着一列空平板，柴油机没熄，车窗上白霜结得像毛玻璃。',
          '刚过去的 21 次快车把桥板震得直麻脚底。东头拐角那排日光灯又坏了两只镇流器。',
          '今晚这盘底带转到 B 面第 14 分钟了，前面那段有人拿铅笔标了道红杠，唱到一半会咔哒跳一格——跟当年一样的毛病，不耽误听。',
          '人防通道的铁门关上之后，地面上的卡车声被削掉了所有高频，只剩一阵像心率一样的沉闷震动。',
        ],
        dutyLog: {
          time: '23:12',
          operator: '西站天桥 / 地下二层机房',
          badge: 'TAPE-B',
          content:
            'B 面 14:00 处跳格音未修剪，底噪层混入轻微 50Hz 电网哼声。东头坏灯管待白班电工更换。',
        },
      },
      'permafrost-met': {
        compactTelemetry: '-10.4°C / 冻土 1.18m',
        monologues: [
          '二十三点实况：冻土深度下探至 1.18 米，表层风速十四公里，能见度六公里。',
          '西北角有冷锋压过来，气压计的红指针刚刚自己挪了一格。01:30 后预计出现断崖式降温。',
          '第三印刷厂那扇北窗还在晃，明天白天如果风停了，谁顺道帮门卫把木楔子往里砸两毫米。',
          '金属百叶箱门锁结了一层毛茸茸的白霜，钥匙插进去前得先在掌心捂满十秒。',
        ],
        dutyLog: {
          time: '23:00',
          operator: '天台气象百叶箱 · 观测员',
          badge: 'MET-23',
          content:
            '1024 hPa 冷高压前锋已抵达北郊矿区，预计凌晨两点整干球温度跌破 -16°C，提醒热力站提前校核压差红线。',
        },
      },
      'after-lights': {
        compactTelemetry: '-10.4°C / 亮窗率 22%',
        monologues: [
          '三栋二单元五楼那家刚关了电视，窗帘一拉，楼面上一下暗掉一块。',
          '走廊的声控灯又失灵了，老郑提着半壶开水跺了两脚，灯没亮，楼下门铃倒先误响了一声。',
          '他说今晚暖气片里声音不太对，不是平常那种气泡声，是像有人隔着三堵墙，拿小锤子在铁皮上慢吞吞敲点。',
          '楼下单元门的铁锁响了一声，接着是上楼梯的脚步声，停在四楼，钥匙试了两下才转开。',
        ],
        dutyLog: {
          time: '23:18',
          operator: '煤建院 3 栋二单元值班室',
          badge: 'BLK-03',
          content:
            '当前楼面亮窗率 22%，多为客厅暖光与电视蓝影。二单元主立管出现不规则低频水锤敲击，老郑已提 18 号扳手下泵房听诊。',
        },
      },
      'rail-signal': {
        compactTelemetry: '-10.4°C / 四股道黄灯',
        monologues: [
          '四股道亮黄灯，今晚发往南线的两趟煤车提前并了编组，早半小时放行。',
          'K-7 扳道房里的茶缸冻裂了一只，老韩干脆改用罐头瓶泡茶，说滚水倒进去炸不了才叫结实。',
          '断头支线那边雪积过轨腰了，巡道员说不用扫，反正那节没有派单的车早就没人提了。',
          '钢轨接缝处每间隔二十五米敲响两下，那是整座工业城在午夜唯一不会走音的节拍器。',
        ],
        dutyLog: {
          time: '23:09',
          operator: '货运编组站 K-7 扳道房 · 老韩',
          badge: 'RAIL-K7',
          content:
            '南线并组煤车提前发车。西侧断头支线积雪已过轨腰，尽头旧敞车车门挂锁结薄冰，暂无调车作业单。',
        },
      },
      'number-station': {
        compactTelemetry: 'STANDBY // 02:17',
        monologues: [
          'STANDBY // 94.0 MHz 载波静默值守中……每 12 秒一次微弱校时脉冲。',
          '距离下一次定时发报窗口（02:17）尚余三小时。西山墙预制板天线无明显覆冰。',
          '若想截获五组四位数字电文，请在顶部时钟切入「02:00 深冻」时段。',
        ],
        dutyLog: {
          time: '23:00',
          operator: 'PANEL 94 自动定时钟',
          badge: 'DARK-94',
          content:
            '发报机电键处于待机状态，仅输出空载波与 12 秒间隔校时滴答。定时触发窗口：02:17。',
        },
      },
    },
  },

  act2: {
    id: 'act2',
    actCode: 'ACT II',
    timeLabel: '02:00',
    titleZh: '深冻',
    subtitle: '压差下跌 · 暗频开波 · 全城失眠',
    baseHour: 2,
    baseMinute: 17,
    tempC: -16.8,
    windKmh: 23,
    pressureMpa: 0.422,
    litRatio: 0.05,
    snowDensity: 1.0,
    skyMode: 'deep-freeze',
    curveIndex: 3,
    weatherSummary: '气温 -16.8°C · 西北风 23 km/h · 主干管压差 0.422 MPa（逼近红线）· 横飞密雪',
    dispatches: {
      'night-shift': {
        compactTelemetry: '-16.8°C / 0.422 MPa !',
        monologues: [
          '压差掉到 0.422 了。凌晨两点，热电厂大烟囱的雾压得很低，贴着厂墙往北门扑。',
          '刚才值班电话里有人问七号车间那截墙后头是不是漏了。外包保安拿手电照了一圈，回来啃着冷馒头说光是一堵砌死的红砖。',
          '他当然看不见——那道口子当年就留了半只手宽，平时拿两块松砖糊着，怕冻住里面那截铜嘴子。',
          '雪不是落下来的，是被西北风贴着电车线横着刮过去的，路灯底下只剩一排斜着的亮线。',
        ],
        dutyLog: {
          time: '02:06',
          operator: '四号热电厂北门 · 紧急抄表',
          badge: 'ALERT-P',
          content:
            '主干管压差跌至 0.422 MPa，距警戒线仅差 0.002。七号辅机封墙排水沟热汽明显增浓，需立即核查暗阀状态。',
        },
        redacted: {
          id: 'red-01-b',
          clueId: 'CLUE-01',
          label: '涂黑档案 · 七号辅机暗阀位置',
          coverHint: '滑动擦拭查看封墙后实况',
          revealedText:
            '04 厂 07 辅机间（0407）并未彻底爆破：西墙两块活砖后保留 300mm 备用回水支管与手动暗阀，紧要关头可直接泄压补水。',
        },
      },
      'concrete-echo': {
        compactTelemetry: '-16.8°C / 摩斯渗漏',
        monologues: [
          '凌晨两点零九分，天桥东头那盏坏日光灯彻底灭了。桥底下一列货车正在慢溜车，车轮压过钢轨接缝，“咚、咚”，隔得很匀。',
          '我把收音机音量调小两格，贴近铁栏杆听了一会儿——风声底下面夹着一股极稳的滴答声。',
          '频率不是火车，像是有人在两公里外的楼顶，拿冷手指敲开一只老电键，把指针慢慢滑向 94.0 吧。',
          '凌晨两点四十，整栋预制板楼的重量都压在地下室的承重柱上，声音在这里走得很慢。',
        ],
        dutyLog: {
          time: '02:09',
          operator: '西站天桥拾音点',
          badge: 'RF-LEAK',
          content:
            '91.4 MHz 上沿出现微弱短波侧瓣串扰，节律呈四位分组滴答脉冲，发射源方位指向西北 2.1 km 红星路 19 号楼顶（94.0 MHz）。',
        },
      },
      'permafrost-met': {
        compactTelemetry: '-16.8°C / 冻土 1.31m',
        monologues: [
          '两点实况：零下十六点八度，冷空气彻底蹲实了。表层冻土刚穿过一点三米线，铸铁水管接头开始发脆。',
          '下面插播一条没人署名的值班交接补记——核心压差红线段落已在文稿抽屉里被碳粉涂黑。',
          '雷达扫过北郊矿区与热电厂至煤建院中段地下管线时，出现持续低频回波异常。',
          '零下十六点八度的时候，呼吸本身就是一件有重量的事，肺叶里像含进了一口刚擦过的冰铁。',
        ],
        dutyLog: {
          time: '02:03',
          operator: '冻土气象观测台 · 紧急补记',
          badge: 'REDLINE',
          content:
            '冻土深达 1.31m，阵风 23 km/h。下列红线规程由第三印刷厂早年盲压铅字排印，纸面核心数字已被黑墨覆盖。',
        },
        redacted: {
          id: 'red-03',
          clueId: 'CLUE-03',
          label: '涂黑压差表 · 临界红线条款',
          coverHint: '手指滑动擦拭显影 0420 警戒线',
          revealedText:
            '凡零下十二度以下且主管压差触及 0.420 MPa 临界线，煤建院与七号间不得擅自停循环泵。老水泥楔子受不住干冻，先渗水，再崩口。',
        },
      },
      'after-lights': {
        compactTelemetry: '-16.8°C / 亮窗率 5%',
        monologues: [
          '凌晨两点，全楼亮窗率掉到百分之五，只剩零星冷白日光灯和一盏长明的暖橘台灯。',
          '刚接通一通深夜热线——听众说，灶台铝壶干响了一声，暖气片又敲了两下，跟九七年十一月十九那晚一样。',
          '“我哥那晚在编组站替人夜班，回来右耳朵里往外流黄水，光说全城像一口捂死盖子的铝锅。”',
          '完整电话实录已录入节目文稿抽屉，点击展开查阅 1997.11.19 当夜对话。',
        ],
        dutyLog: {
          time: '02:14',
          operator: '102.8 午夜直线电话台',
          badge: 'CALL-04',
          content:
            '接听来自煤建院附近住户来电，背景有旧纸张摩擦声与暖气放气阀滴水声。已将完整对话转写为热线实录。',
        },
        hotline: {
          title: '深夜热线实录 · 1997.11.19',
          lineCode: 'LINE-04 // 02:14:22',
          unlockClueId: 'CLUE-02',
          turns: [
            {
              speaker: '值班台',
              role: 'host',
              text: '喂，讲吧，这会儿还开着灯？',
            },
            {
              speaker: '听众（女声）',
              role: 'caller',
              stageNote: '语速极慢，背景有旧挂历纸张摩擦声',
              text: '不是灯，是灶台上铝壶干了，响了一声把我叫醒了。刚才暖气片又敲了两下，跟 97 年冬天一样。',
            },
            {
              speaker: '值班台',
              role: 'host',
              text: '那年十一月十九？',
            },
            {
              speaker: '听众（女声）',
              role: 'caller',
              text: '嗯，就是那天。半夜两点多，蒸汽吹哨子吹得整栋楼玻璃都在颤。我哥那晚在编组站替人夜班，回来右耳朵里往外流黄水，问他听见啥了，他光说“全城像一口捂死盖子的铝锅”。后来他去了南方，信寄了两封就不寄了。今儿翻旧褂子，摸出个没剪线头的老厂徽。',
            },
          ],
        },
      },
      'rail-signal': {
        compactTelemetry: '-16.8°C / 四股道红灯锁定',
        monologues: [
          '两点十五分，西站四股道红灯锁定，不准进车。老韩提着铁皮壳马灯顺着断头线走了半截。',
          '他说雪已经漫到 C64-4073 的轴箱了，车门挂着铁锈锁，锁眼灌满冰，得拿打火机烤三十秒才能插进钥匙。',
          '“别嫌旧，”老韩在对讲机里咳了两声，“里面那六块紫铜法兰垫片，当年擦得比脸还亮。”',
          '信号机从冷白跳回暗红的那一刻，铁轨上的震动并没有立刻停下，它还要顺着碎石道床再走三十秒。',
        ],
        dutyLog: {
          time: '02:15',
          operator: 'K-7 扳道房 · 断头支线点检',
          badge: 'C64-4073',
          content:
            '四股道闭塞红灯锁定。老韩用打火机烤化断头支线尽头 C64-4073 敞车铁锁，清点车厢铁柜内涂黄油紫铜法兰垫片六片，完好。',
        },
        redacted: {
          id: 'red-04',
          clueId: 'CLUE-04',
          label: '涂黑调车单 · 断头线敞车清单',
          coverHint: '滑动擦拭显影 C64-4073 封存物资',
          revealedText:
            '无派单敞车钢印编号 C64-4073：非报废鬼车，系 1997 冻夜后民间私留的应急仓，封存紫铜法兰垫片六片与备用铸铁炉条。',
        },
      },
      'number-station': {
        compactTelemetry: 'ACTIVE // 02:17 TX',
        monologues: [
          '0407 · 1119 · 0420 · 4073 · 0094 —— 定时钟已接通电键，五组数字电文正在循环播发。',
          '·--· ·- -. . .-.. // PANEL —— 94 号预制板墙反射短波载波正常，压差跌破临界线时自动点名。',
          '0407 · 1119 · 0420 · 4073 · 0094 —— 若已集齐五条跨频卷宗线索，请前往录存箱解译 1999 年退信。',
        ],
        dutyLog: {
          time: '02:17',
          operator: 'PANEL 94 定时发报机',
          badge: 'TX-LIVE',
          content:
            '自动定时钟触发 02:17 播发程序：循环三遍 0407 — 1119 — 0420 — 4073 — 0094，尾随 1.5 秒摩斯短码 PANEL。',
        },
      },
    },
  },

  act3: {
    id: 'act3',
    actCode: 'ACT III',
    timeLabel: '04:40',
    titleZh: '破晓前',
    subtitle: '蒸汽回稳 · 第一班早班灯 · 未眠者收台',
    baseHour: 4,
    baseMinute: 40,
    tempC: -14.1,
    windKmh: 8,
    pressureMpa: 0.451,
    litRatio: 0.11,
    snowDensity: 0.22,
    skyMode: 'pre-dawn',
    curveIndex: 5,
    weatherSummary: '气温 -14.1°C（微回）· 西北风 8 km/h · 压差 0.451 MPa（脱离险境）· 稀疏缓停',
    dispatches: {
      'night-shift': {
        compactTelemetry: '-14.1°C / 0.451 MPa OK',
        monologues: [
          '四点四十，压差爬回 0.451 了。刚才热电厂西墙边上有辆自行车碾过雪壳，留下一道歪歪扭扭的车辙。',
          '那车转进四号厂旁边那条窄巷，十分钟后又出来，车把上挂了个沾满煤灰的黑布工具兜。',
          '天快亮了，早班第一趟公交司机正在车场里热车，排气管突突喷白烟，这晚算扛过去了。',
          '天边开始透出一道极薄的冷青灰，街口高压钠灯的橘光显得没那么刺眼了。',
        ],
        dutyLog: {
          time: '04:40',
          operator: '四号热电厂北门 · 黎明回表',
          badge: 'STABLE',
          content:
            '主干管压差稳步回升至 0.451 MPa，脱离 0.420 红线区。西墙窄巷发现一道新压自行车辙，未留巡检签字。',
        },
      },
      'concrete-echo': {
        compactTelemetry: '-14.1°C / 底带末段',
        monologues: [
          '磁带快走到底了，塑料轴发出一股轻微的“咔哒、咔哒”空转声。',
          '刚才 04:22 我把西山墙那盘旧底带顺手翻了一面，背面空白处竟有极轻的三长两短电波印子。',
          '没删干净，大概是当年第一任值班员周敏录完忘按抹音头了。天边发青，铁西的电线杆子一根一根从灰里长出来了。',
          '低音顺着钢筋水泥柱慢慢退潮，天亮前这盘带子替整座城守完了最后二十分钟。',
        ],
        dutyLog: {
          time: '04:22',
          operator: '地下二层磁带机房',
          badge: 'SIDE-B END',
          content:
            '旧底带翻面空白处检出未抹净短码印迹：·--· ·- -. . .-..（PANEL），标注指向红星路 19 号顶楼第 94 号灰墙预制板。',
        },
        redacted: {
          id: 'red-05',
          clueId: 'CLUE-05',
          label: '涂黑磁带尾签 · 0094 坐标',
          coverHint: '滑动擦拭查看周敏留下的尾签',
          revealedText:
            '94 号预制板（0094）西山墙内侧离地 1.1m 第四块松砖后藏有牡丹铁皮饼干盒，内压 1999 年退信一封。',
        },
      },
      'permafrost-met': {
        compactTelemetry: '-14.1°C / NW 8km/h',
        monologues: [
          '破晓前实况：风速掉到八公里，西风转微弱西北风。今晚最低温定格在零下十七点二度（03:40）。',
          '没破 1997 年那晚的记录，只差半度。气压计里的红针停止往下掉了。',
          '第三印刷厂那扇北窗也不再敲打木框，大约是结了一层新霜，把它自己冻住了。',
          '东侧天际线出现青灰色微光，天台供暖压力曲线已平稳回到安全区间。',
        ],
        dutyLog: {
          time: '04:40',
          operator: '天台气象台 · 黎明收报',
          badge: 'MET-0440',
          content:
            '最低气温止步于 -17.2°C，未刷新 1997.11.19 极值。压差回稳，降雪趋停，早班交接准备就绪。',
        },
      },
      'after-lights': {
        compactTelemetry: '-14.1°C / 早班亮窗 11%',
        monologues: [
          '早点铺的三轮车刚从煤建院门口晃过去，车铃锈了，发出来的声音闷得像扣在棉被里的碗。',
          '三栋二单元一楼值班室的灯关了，窗户上却多出一点红彤彤的烟头亮，一吸一暗，大概老郑还没脱大衣，靠着暖气片眯着了。',
          '这楼里的暖气片总算不再发出敲铁皮的声音，只剩里面温热的铁水咕噜咕噜往五楼走。',
          '六层板楼里陆续亮起几扇冷白色的厨房灯，那是早起熬粥和赶第一班车的人。',
        ],
        dutyLog: {
          time: '04:42',
          operator: '煤建院 3 栋 · 晨间巡查',
          badge: 'DAWN-11%',
          content:
            '亮窗率由 5% 回升至 11%（多为早班厨房冷白灯）。主立管水锤敲击声完全平息，暖气片恢复平稳循环声。',
        },
      },
      'rail-signal': {
        compactTelemetry: '-14.1°C / 四股道转绿',
        monologues: [
          '四股道转绿，凌晨第一列北上货车准备通过，司机的车灯打在雾里，像两根粗得发毛的白柱子。',
          '老韩把 K-7 房里那只装满茶渣的罐头瓶倒在雪堆上，烫出了一个小黑坑。',
          '他回头瞄了一眼断头线上那节积雪的 C64-4073 车皮，拉灭了窗前的小台灯。天亮以后，白班的人大概还是不会走近那条支线。',
          '前方区间空闲，早班信号灯在铁青色的天光里慢慢淡了下去。',
        ],
        dutyLog: {
          time: '04:45',
          operator: 'K-7 扳道房 · 收班日志',
          badge: 'GREEN-CLR',
          content:
            '四股道闭塞转绿，首趟北上货车顺利通过。老韩熄灭台灯交接白班，断头支线恢复静默。',
        },
      },
      'number-station': {
        compactTelemetry: 'DECRYPT // 0094',
        monologues: [
          '04:40 发报机已停播数字组。西山墙灰砖在晨雾里泛出一层冷白碱霜。',
          '0407 · 1119 · 0420 · 4073 · 0094 —— 今夜五组点名全部回执完毕，主管压差已脱险。',
          '天亮了就拉闸歇会吧。集齐五条线索后，可在此或录存箱开启 94 号墙后 1999 年退信。',
        ],
        dutyLog: {
          time: '04:40',
          operator: 'PANEL 94 顶层值班台',
          badge: 'END-TX',
          content:
            '自动电键已复位断开。五条跨频卷宗集齐后，可直接开启 94 号预制板墙后铁皮饼干盒内的终章退信。',
        },
      },
    },
  },
};

export const WORLD_ACT_ORDER: WorldActId[] = ['act1', 'act2', 'act3'];

/** Maps real or nocturnal clock hour into the matching dramatic act */
export function resolveActFromHour(hour: number): WorldActId {
  if (hour === 23 || hour === 0) return 'act1';
  if (hour >= 1 && hour <= 3) return 'act2';
  return 'act3';
}
