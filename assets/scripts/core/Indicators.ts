/**
 * 国家指标定义：名称、单位、取值范围与显示方式。
 * 不同指标采用不同的数据类型（货币、指数、百分比、月度比率、评分、正负量表、点数）。
 */

export type IndicatorKind = 'currency' | 'index' | 'percent' | 'monthlyRate' | 'score' | 'signed' | 'points' | 'bigIndex';

export interface IndicatorDef {
    key: string;
    name: string;
    short: string;
    kind: IndicatorKind;
    unit: string;
    min: number;
    max: number;
    /** true: 越高越好；false: 越低越好；null: 无明确方向 */
    higherIsBetter: boolean | null;
    description: string;
    /** 是否在界面中展示 */
    visible: boolean;
}

const BIG = 1e30;

export const INDICATORS: IndicatorDef[] = [
    { key: 'treasury', name: '国库余额', short: '国库', kind: 'currency', unit: '{currency}', min: -BIG, max: BIG, higherIsBetter: true, visible: true,
        description: '中央政府可动用的现金储备。财政赤字先消耗国库，低于安全线时自动发行国债；债券市场无法吸收的部分由中央银行贴现国库券，即直接印钞。' },
    { key: 'debt', name: '政府债务', short: '债务', kind: 'currency', unit: '{currency}', min: 0, max: BIG, higherIsBetter: false, visible: true,
        description: '以金马克计的政府债务存量。新增借款与印钞融资会增加债务；通货膨胀会稀释以纸马克计价的旧债。' },
    { key: 'revenue', name: '财政收入', short: '收入', kind: 'currency', unit: '{currency}/月', min: 0, max: BIG, higherIsBetter: true, visible: true,
        description: '上月财政收入：所得税、企业税、消费税与关税、国有企业收入。征税效率取决于行政能力；高通胀会侵蚀滞后征收的税款实际价值。' },
    { key: 'expenditure', name: '财政支出', short: '支出', kind: 'currency', unit: '{currency}/月', min: 0, max: BIG, higherIsBetter: null, visible: true,
        description: '上月财政支出：行政、军费、战争抚恤、社会支出、政策项目、债务利息与战争赔款。' },
    { key: 'industrialOutput', name: '工业生产指数', short: '工业', kind: 'index', unit: '1913=100', min: 5, max: 160, higherIsBetter: true, visible: true,
        description: '工业产出相对于战前1913年的水平。受总需求、生产潜力、罢工、粮食与投资信心影响。' },
    { key: 'potentialOutput', name: '生产潜力', short: '潜力', kind: 'index', unit: '1913=100', min: 20, max: 160, higherIsBetter: true, visible: false,
        description: '在需求充足时工业可以达到的产出水平。随战后复员、投资与基础设施逐步恢复。' },
    { key: 'unemployment', name: '失业率', short: '失业', kind: 'percent', unit: '%', min: 0.5, max: 45, higherIsBetter: false, visible: true,
        description: '劳动力中失业者的比例。主要由产出缺口决定，复员士兵、公共工程等也有直接影响。' },
    { key: 'inflation', name: '通货膨胀率', short: '通胀', kind: 'monthlyRate', unit: '%/月', min: -3, max: 300, higherIsBetter: null, visible: true,
        description: '物价月度上涨率（界面同时显示年化值）。货币增发、实际货币需求下降、粮食短缺、工资与赔款转移压力都会推高通胀。' },
    { key: 'expectedInflation', name: '通胀预期', short: '预期', kind: 'monthlyRate', unit: '%/月', min: -3, max: 300, higherIsBetter: false, visible: false,
        description: '公众预期的月通胀率。预期越高，人们越不愿持有纸币，货币流通速度上升。' },
    { key: 'priceLevel', name: '物价指数', short: '物价', kind: 'bigIndex', unit: '1919年1月=100', min: 1, max: BIG, higherIsBetter: null, visible: true,
        description: '国内批发物价指数。' },
    { key: 'wageIndex', name: '名义工资指数', short: '工资', kind: 'bigIndex', unit: '1919年1月=100', min: 1, max: BIG, higherIsBetter: null, visible: false,
        description: '名义工资水平。工资随物价调整，但存在滞后，调整速度取决于工会组织与劳动保护。' },
    { key: 'realMoney', name: '实际货币存量', short: '货币', kind: 'currency', unit: '{currency}', min: 30, max: BIG, higherIsBetter: null, visible: false,
        description: '按金马克计算的流通货币价值。通胀预期上升时，公众抛售纸币，实际货币存量萎缩。' },
    { key: 'moneyDemandBase', name: '货币需求基数', short: '', kind: 'currency', unit: '', min: 1, max: BIG, higherIsBetter: null, visible: false, description: '' },
    { key: 'moneySupply', name: '货币供应指数', short: '货币', kind: 'bigIndex', unit: '1919年1月=100', min: 1, max: BIG, higherIsBetter: null, visible: true,
        description: '名义货币供应量。印钞融资使其增长。' },
    { key: 'currencyCredibility', name: '货币信用', short: '信用', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: true, visible: true,
        description: '公众与市场对马克的信心。决定国债发行能力与货币需求。持续印钞与高通胀会侵蚀信用。' },
    { key: 'foodSupply', name: '粮食供应', short: '粮食', kind: 'index', unit: '100=充足', min: 20, max: 130, higherIsBetter: true, visible: true,
        description: '城市粮食供应水平。受季节、农民配合程度、封锁、进口与价格管制影响。' },
    { key: 'reparations', name: '赔款负担', short: '赔款', kind: 'currency', unit: '{currency}/月', min: 0, max: BIG, higherIsBetter: false, visible: true,
        description: '每月须支付的战争赔款。须以外汇或黄金支付，除财政负担外还会压低马克汇率。' },
    { key: 'foreignAid', name: '外国援助', short: '援助', kind: 'currency', unit: '{currency}/月', min: 0, max: BIG, higherIsBetter: true, visible: false,
        description: '每月到账的外国经济援助。计入财政收入，同时带来援助粮与原料进口。' },
    { key: 'challenger', name: '挑战者声望', short: '挑战者', kind: 'percent', unit: '% 预计得票', min: 0, max: 100, higherIsBetter: false, visible: false,
        description: '体制外挑战者（如法国剧本中的路易-拿破仑）若现在参选，预计能拿到的选票比例。由剧本的 dynamics 驱动。' },
    { key: 'violence', name: '派系暴力', short: '暴力', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: false, visible: false,
        description: '乡间与城镇中党派之间的仇杀、袭击与报复的烈度。暴力越高，社会越不稳定，政府的合法性也越低。' },
    { key: 'conspiracy', name: '军中密谋', short: '密谋', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: false, visible: false,
        description: '反对政府的将军、旧权贵与外国使节之间串联的紧密程度。密谋越深，政变风险越高。' },
    { key: 'strikeIntensity', name: '罢工强度', short: '罢工', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: false, visible: true,
        description: '劳资冲突的激烈程度。取决于工人支持度、组织能力与激进程度。' },
    { key: 'demobilization', name: '复员压力', short: '', kind: 'percent', unit: '%', min: 0, max: 20, higherIsBetter: false, visible: false,
        description: '尚未安置的退伍士兵对失业率的额外压力。' },
    { key: 'recovery', name: '战后转产进度', short: '', kind: 'score', unit: '', min: 0, max: 1, higherIsBetter: true, visible: false,
        description: '军工转向民用生产的进度（0-1）。' },
    { key: 'stability', name: '社会稳定度', short: '稳定', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: true, visible: true,
        description: '社会秩序与安定程度。受派系支持与激进程度、罢工、失业、粮食与通胀影响。' },
    { key: 'legitimacy', name: '政府合法性', short: '合法性', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: true, visible: true,
        description: '民众对共和政府统治权的认可。受各阶层支持、民主制度、经济表现与国际地位影响。决定政治资本收入。' },
    { key: 'adminCapacity', name: '行政执行能力', short: '行政', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: true, visible: true,
        description: '国家机器执行政策和征税的能力。决定税收征收效率、政策执行效率和每月可推行的改革数量。' },
    { key: 'internationalRelations', name: '国际关系', short: '外交', kind: 'signed', unit: '-100~+100', min: -100, max: 100, higherIsBetter: true, visible: true,
        description: '与协约国及国际社会的关系。负值代表敌对，正值代表合作。影响赔款谈判、粮食进口、出口与外国贷款。' },
    { key: 'politicalCapital', name: '政治资本', short: '政治资本', kind: 'points', unit: '点', min: 0, max: 99, higherIsBetter: true, visible: true,
        description: '推行政策和处理事件所需的政治筹码。每月按合法性、议会支持和稳定度获得，有上限，不能无限积累。' },
    { key: 'parliamentSupport', name: '议会支持率', short: '议会', kind: 'percent', unit: '% 席位', min: 0, max: 100, higherIsBetter: true, visible: true,
        description: '执政联盟在议会中所占席位比例。低于50%时，需要议会批准的政策只能以紧急法令推行。选举时按各阶层支持度重新计算。' },
    { key: 'democraticNorms', name: '民主制度巩固度', short: '民主', kind: 'score', unit: '/100', min: 0, max: 100, higherIsBetter: null, visible: true,
        description: '议会民主、法治与公民权利的巩固程度。紧急法令、镇压与政变会削弱它；长期稳定的宪政运作会巩固它。' },
];

export const INDICATOR_MAP: { [key: string]: IndicatorDef } = {};
for (const d of INDICATORS) INDICATOR_MAP[d.key] = d;

/** 派系属性的定义 */
export const FACTION_ATTRS: { key: string; name: string }[] = [
    { key: 'support', name: '政府支持度' },
    { key: 'influence', name: '政治影响力' },
    { key: 'organization', name: '组织能力' },
    { key: 'radicalism', name: '激进程度' },
];

/** 派生指标（不存储，由状态计算） */
export const DERIVED_NAMES: { [key: string]: string } = {
    realWage: '实际工资指数',
    deficit: '月度财政赤字',
    deficitRatio: '赤字占收入比',
    annualInflation: '年化通胀率',
    runwayMonths: '国库可支撑月数',
    popularSupport: '民众平均支持度',
    powerSupport: '权势集团支持度',
    powerRadicalism: '权势集团激进度',
    coupRisk: '政变风险',
    debtToRevenue: '债务/年收入',
    outputGap: '产出缺口',
    efficiency: '政策执行效率',
    maxReforms: '每月改革上限',
    printed: '上月印钞融资',
    bonds: '上月国债发行',
};
