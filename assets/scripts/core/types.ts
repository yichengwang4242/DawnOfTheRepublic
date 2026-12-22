/**
 * 核心数据类型。本目录 (core/) 不依赖 Cocos 引擎，可在 Node 中直接测试。
 * 全部可变游戏状态集中在 GameState 中（纯 JSON 可序列化），各系统是无状态的服务。
 */

export type Dict<T> = { [key: string]: T };

/* ------------------------------------------------------------------ */
/* 条件表达式（数据驱动）                                               */
/* ------------------------------------------------------------------ */

export interface CompareCondition {
    var: string;
    gt?: number;
    gte?: number;
    lt?: number;
    lte?: number;
    eq?: number | string;
    ne?: number | string;
    in?: (number | string)[];
    label?: string;
}
export interface AllCondition { all: Condition[]; label?: string }
export interface AnyCondition { any: Condition[]; label?: string }
export interface NotCondition { not: Condition; label?: string }
export type Condition = CompareCondition | AllCondition | AnyCondition | NotCondition;

export interface ConditionExplain {
    text: string;
    pass: boolean;
    children?: ConditionExplain[];
    /** 剧本为这组条件写了说明：显示说明即可，不必展开子条件 */
    labeled?: boolean;
}

/* ------------------------------------------------------------------ */
/* 效果（所有状态修改的统一描述）                                        */
/* ------------------------------------------------------------------ */

/** 立即数值修改：target 形如 state.treasury / faction.workers.support / flag.x */
export interface ChangeEffect { type?: 'change'; target: string; add?: number; mul?: number; set?: number; label?: string }
/** 持续若干回合、每回合生效的修正。target 为 lever.* 时作为经济杠杆参与计算，否则每回合直接累加 */
export interface ModifierEffect { type: 'modifier'; id?: string; target: string; add: number; duration: number; label?: string }
/** 派系的持续性看法（进入支持度目标值，逐回合到期） */
export interface OpinionEffect { type: 'opinion'; faction: string; value: number; duration: number; label?: string }
/** 安排后续事件 */
export interface ScheduleEffect { type: 'schedule'; event: string; delay: number; chance?: number }
/** 延迟效果 */
export interface DelayedEffect { type: 'delayed'; delay: number; effects: Effect[]; label?: string }
/** 随机结果（经由可设种子的随机数服务） */
export interface ChanceEffect { type: 'chance'; chance: number; effects: Effect[]; otherwise?: Effect[]; label?: string }
/** 条件效果 */
export interface IfEffect { type: 'if'; condition: Condition; effects: Effect[]; otherwise?: Effect[] }
export interface RevokePolicyEffect { type: 'revokePolicy'; policy: string }
export interface GameOverEffect { type: 'gameOver'; ending: string }
export interface NewsEffect { type: 'news'; headline: string; body?: string; priority?: number }
/** 举行选举，按各派系人口占比与支持度重新计算议会支持率 */
export interface ElectionEffect { type: 'election'; bias?: number }

export type Effect =
    | ChangeEffect | ModifierEffect | OpinionEffect | ScheduleEffect | DelayedEffect | ChanceEffect
    | IfEffect | RevokePolicyEffect | GameOverEffect | NewsEffect | ElectionEffect;

/* ------------------------------------------------------------------ */
/* 剧本配置（静态数据）                                                  */
/* ------------------------------------------------------------------ */

export interface Sensitivity {
    var: string;
    weight: number;
    ref: number;
    min?: number;
    max?: number;
    label: string;
}

/** 派系的社会角色，决定其行为如何作用于国家（便于其他剧本复用） */
export type FactionRole = 'labor' | 'agrarian' | 'capital' | 'middle' | 'military' | 'bureaucracy' | 'other';

export interface FactionDef {
    id: string;
    role: FactionRole;
    name: string;
    shortName: string;
    description: string;
    populationShare: number;
    initial: { support: number; influence: number; organization: number; radicalism: number };
    baseSupport: number;
    baseRadicalism: number;
    baseOrganization: number;
    baseInfluence: number;
    interests: string[];
    sensitivities: Sensitivity[];
    /** 派系卡片上的一句话（可用 {parliament} {coupRisk} {strike} {food} {output} {efficiency}）；激进程度 ≥ 55 时用 noteRadical */
    note?: string;
    noteRadical?: string;
}

export interface PolicyDelayed { delay: number; effects: Effect[]; label?: string; requiresActive?: boolean }
export interface PolicyConditional { condition: Condition; effects: Effect[]; label: string }

export interface PolicyDef {
    brief?: [string, string];
    id: string;
    name: string;
    category: string;
    description: string;
    conditions?: Condition;
    pcCost: number;
    upfrontCost: number;
    /** 生效时间：实施后经过多少回合开始产生持续效果 */
    delay: number;
    revocable: boolean;
    minDuration: number;
    revokePcCost: number;
    requiresParliament: boolean;
    exclusive?: string[];
    /** 经济杠杆（持续参与经济计算） */
    levers?: Dict<number>;
    immediate?: Effect[];
    ongoing?: Effect[];
    conditional?: PolicyConditional[];
    delayed?: PolicyDelayed[];
    onRevoke?: Effect[];
    /** 派系态度：政策有效期间计入派系支持度目标 */
    factionReactions: Dict<number>;
    sideEffects: string[];
    summary: { immediate: string[]; ongoing: string[]; longTerm: string[] };
    news?: { headline: string; body: string };
}

export interface EventOption {
    id: string;
    text: string;
    description?: string;
    conditions?: Condition;
    pcCost?: number;
    fiscalCost?: number;
    effects: Effect[];
    followUps?: { event: string; delay: number; chance?: number }[];
    news?: { headline: string; body: string; priority?: number };
    hint?: string;
}

export interface EventDef {
    id: string;
    title: string;
    category: string;
    description: string;
    trigger?: Condition;
    earliestTurn: number;
    latestTurn?: number;
    weight: number;
    weightModifiers?: { condition: Condition; mul?: number; add?: number }[];
    cooldown: number;
    repeatable: boolean;
    priority?: 'normal' | 'crisis';
    chainOnly?: boolean;
    historical?: string;
    options: EventOption[];
}

export interface NewsRule {
    id: string;
    condition: Condition;
    priority: number;
    headline: string[];
    body: string[];
    section?: string;
}

export interface AdvisorRule {
    id: string;
    condition: Condition;
    speaker: string;
    text: string;
    priority: number;
}

export interface NewsConfig {
    rules: NewsRule[];
    fillers: { headline: string; body: string }[];
    policyEnacted: { headline: string; body: string };
    policyRevoked: { headline: string; body: string };
    advisors: AdvisorRule[];
}

export interface EndingFactor { var: string; weight: number; min: number; max: number; label: string }
export interface EndingDef {
    id: string;
    name: string;
    tone: 'good' | 'mixed' | 'bad';
    description: string;
    requires?: Condition;
    factors: EndingFactor[];
    epilogue: string;
    /** 评分缩放（兜底结局用较低系数） */
    scoreScale?: number;
    /** 仅能通过 gameOver 效果提前触发 */
    earlyOnly?: boolean;
}

/** 结局在某个模式下可覆盖的字段 */
export type EndingOverride = Partial<Pick<EndingDef, 'requires' | 'factors' | 'scoreScale' | 'description' | 'epilogue'>>;

/** 游戏模式：同一剧本的不同长度（见 core/Modes.ts） */
export interface GameModeDef {
    id: string;
    /** 短名，用于存档标签：“短局” */
    name: string;
    /** 标题页上的选项文字：“短局 · 18 个月” */
    label: string;
    maxTurns: number;
    /** 标题页副标题（不填用剧本的 subtitle） */
    subtitle?: string;
    /** 接在剧本简介之后的一句，说明这一局从哪里到哪里 */
    goal?: string;
    /** 新手须知里对最后一个月的说明（可选） */
    finale?: string;
    /** 执政期满时结局弹窗的标题 */
    endTitle: string;
    /** 按结局 id 覆盖字段 */
    endingOverrides?: Dict<EndingOverride>;
}

export interface CrisisRule {
    id: string;
    name: string;
    condition: Condition;
    warnCondition: Condition;
    turnsToTrigger: number;
    ending: string;
    warning: string;
    advice: string;
}

export interface EconomyParams {
    refOutput: number;
    wageBase: number;
    profitBase: number;
    consumptionBase: number;
    incomeTaxRate: number;
    corporateTaxRate: number;
    consumptionTaxRate: number;
    stateEnterpriseBase: number;
    taxLagMonths: number;
    adminSpending: number;
    militarySpending: number;
    pensionSpending: number;
    socialBaseSpending: number;
    foodSubsidy: number;
    interestRateAnnual: number;
    treasuryFloor: number;
    bondCapacityBase: number;
    baseMoneyGrowth: number;
    moneyDemandElasticity: number;
    moneyAdjustSpeed: number;
    potentialMax: number;
    potentialRecovery: number;
    naturalUnemployment: number;
    okunCoefficient: number;
    foodBase: number;
    intlEquilibrium: number;
    laborForceMillions: number;
    /** 粮食季节曲线（1—12 月，不填用欧洲的收获季） */
    season?: number[];
    /** 金额尺度：本剧本一单位货币相当于魏玛剧本的多少（不填为 1）。用于经济模型里的固定金额常数 */
    moneyScale?: number;
    /** 与支持度无关的罢工底数（新成立的工会接连罢工），默认 0 */
    strikeBase?: number;
    /** 界面上显示的最小金额变化，单位为百万，默认 0.5；国库规模很小的剧本（墨西哥）要设得更小，否则几十万的开支会显示成 0 */
    moneyStep?: number;
    /** 每单位外国援助带来的粮食与产能利用率（不填为 0） */
    aidFoodFactor?: number;
    /** 外国援助每月的自然变化（负数为逐年缩减）与下限 */
    aidTrend?: number;
    aidFloor?: number;
    aidOutputFactor?: number;
}

export interface PoliticsParams {
    pcBase: number;
    pcCap: number;
    decreePcSurcharge: number;
    baseReformsPerTurn: number;
    revokeCooldown: number;
    maxEventsPerTurn: number;
}

export interface ScenarioMeta {
    id: string;
    name: string;
    subtitle: string;
    country: string;
    description: string;
    startYear: number;
    startMonth: number;
    maxTurns: number;
    newspaperName: string;
    currencyName: string;
    initialState: Dict<number>;
    initialFlags: Dict<number>;
    economy: EconomyParams;
    politics: PoliticsParams;
    /** 历史日程。force：即使本月公文已满也照样送达（用于选举等不能错过的节点） */
    scheduledEvents: { event: string; turn: number; force?: boolean }[];
    crisisRules: CrisisRule[];
    policyCategories: { id: string; name: string }[];
    /** 可选的游戏模式；没有时只有按 maxTurns 的完整模式 */
    modes?: GameModeDef[];
    /** 新游戏默认模式 */
    defaultMode?: string;
    /** 界面与经济解释用的术语（见 ScenarioTerms），如 office、memoHeader、rev.incomeTax */
    terms?: Dict<string>;
    /** 覆盖指标的名称、单位、说明、是否显示、上下限 */
    indicatorOverrides?: Dict<Partial<IndicatorOverride>>;
    /** “就职须知”里随剧本变化的文字 */
    guide?: ScenarioGuide;
    /** 报纸售价：物价指数为 100 时的价格与单位（不填用魏玛的芬尼/马克写法） */
    newspaperPrice?: { base: number; unit: string };
    /** 开局即在实施的政策（不收费用、不触发即时效果） */
    initialPolicies?: string[];
    /** 剧本自定义的慢变量（见 DynamicDef） */
    dynamics?: DynamicDef[];
    /** 右侧“重要指标”显示的指标（不填用引擎默认） */
    sidePanel?: string[];
}

/**
 * 慢变量：每月按构成项算出目标值，再以 speed 的比例向目标靠拢；构成写入 state.drivers 供界面解释。
 * 构成项要么是常数（value），要么读取一个变量路径：weight ×（变量 − ref），可设上下限。
 */
export interface DynamicComponent { label: string; value?: number; var?: string; weight?: number; ref?: number; min?: number; max?: number }
/** 慢变量反过来影响稳定度、合法性、行政能力的目标值，或直接加到政变风险上：weight ×（慢变量 − ref），可设上下限 */
export interface DynamicFeed { into: 'stability' | 'legitimacy' | 'admin' | 'coupRisk'; label: string; weight: number; ref?: number; min?: number; max?: number }
export interface DynamicDef {
    /** 目标指标，如 state.challenger */
    target: string;
    label: string;
    speed: number;
    /** 启用条件（不满足时该指标不变） */
    when?: Condition;
    components: DynamicComponent[];
    /** 反馈：进入社会稳定度、政府合法性或行政能力的目标构成，或加到政变风险上 */
    feeds?: DynamicFeed[];
}

export interface IndicatorOverride {
    name: string;
    short: string;
    unit: string;
    description: string;
    visible: boolean;
    min: number;
    max: number;
}

export interface ScenarioGuide {
    /** 任务说明，可用 {months}、{endYear}、{endMonth} */
    mission?: string;
    /** 三种压力：[名称, 说明] */
    pressures?: [string, string][];
    /** 红线标题与说明 */
    redLinesTitle?: string;
    redLines?: string;
}

export interface Scenario {
    meta: ScenarioMeta;
    factions: FactionDef[];
    policies: PolicyDef[];
    events: EventDef[];
    news: NewsConfig;
    endings: EndingDef[];
    factionMap: Dict<FactionDef>;
    policyMap: Dict<PolicyDef>;
    eventMap: Dict<EventDef>;
    endingMap: Dict<EndingDef>;
}

/* ------------------------------------------------------------------ */
/* 运行时状态（全部可序列化）                                            */
/* ------------------------------------------------------------------ */

export interface CountryStateData {
    treasury: number;
    debt: number;
    revenue: number;
    expenditure: number;
    industrialOutput: number;
    potentialOutput: number;
    unemployment: number;
    /** 月通胀率（百分比，3.5 表示每月 3.5%） */
    inflation: number;
    expectedInflation: number;
    priceLevel: number;
    wageIndex: number;
    realMoney: number;
    moneyDemandBase: number;
    moneySupply: number;
    currencyCredibility: number;
    foodSupply: number;
    reparations: number;
    strikeIntensity: number;
    demobilization: number;
    recovery: number;
    stability: number;
    legitimacy: number;
    adminCapacity: number;
    internationalRelations: number;
    politicalCapital: number;
    parliamentSupport: number;
    democraticNorms: number;
    [key: string]: number;
}

export interface FactionState {
    support: number;
    influence: number;
    organization: number;
    radicalism: number;
}

export interface ActivePolicy {
    id: string;
    enactedTurn: number;
    inEffectFrom: number;
    viaDecree: boolean;
}

export interface PolicyRecord { enactedCount: number; lastEnacted: number; lastRevoked: number; turnsInEffect: number }

export interface ActiveModifier {
    id: string;
    target: string;
    add: number;
    remaining: number;
    label: string;
    source: string;
}

export interface OpinionModifier {
    faction: string;
    value: number;
    remaining: number;
    label: string;
    source: string;
}

export interface DelayedEntry {
    dueTurn: number;
    effects: Effect[];
    label: string;
    source: string;
    policyId?: string;
}

export interface ScheduledEvent { eventId: string; dueTurn: number; source: string }

export interface PendingEvent {
    uid: number;
    eventId: string;
    turn: number;
    origin: 'chain' | 'scheduled' | 'crisis' | 'random' | 'debug';
}

export interface EventLogEntry { count: number; lastTurn: number; lastChoice: string }

export interface LedgerEntry { target: string; delta: number; source: string; label: string }

export interface DriverInfo { target: number; components: { label: string; value: number }[] }

export interface DecisionRecord {
    turn: number;
    eventId: string;
    title: string;
    optionId: string;
    optionText: string;
}

export interface TurnSnapshot {
    turn: number;
    year: number;
    month: number;
    values: Dict<number>;
    factions: Dict<number>;
    decisions: DecisionRecord[];
    enacted: string[];
    revoked: string[];
}

export interface NewsArticle { headline: string; body: string; section: string; priority: number }

export interface Newspaper {
    turn: number;
    year: number;
    month: number;
    masthead: string;
    issue: number;
    headline: NewsArticle;
    articles: NewsArticle[];
    market: string[];
}

export interface ReportLine { label: string; value: string; delta: string; trend: 'up' | 'down' | 'flat'; good: boolean | null }

export interface MonthlyReport {
    turn: number;
    title: string;
    lines: ReportLine[];
    advisors: { speaker: string; text: string }[];
    warnings: string[];
}

export interface CrisisWarning {
    id: string;
    name: string;
    level: 'warning' | 'critical';
    text: string;
    advice: string;
    counter: number;
    turnsToTrigger: number;
}

export interface EndingResult {
    id: string;
    name: string;
    tone: string;
    description: string;
    epilogue: string;
    early: boolean;
    turn: number;
    scores: { id: string; name: string; score: number; eligible: boolean }[];
    highlights: string[];
}

export interface TurnActions {
    enacted: string[];
    revoked: string[];
    decisions: DecisionRecord[];
    news: NewsArticle[];
}

export interface GameStats {
    pcEarned: number;
    pcSpent: number;
    emergencyDecrees: number;
    policiesEnacted: number;
    eventsResolved: number;
    nanGuards: number;
    moneyPrinted: number;
    bondsIssued: number;
}

export interface GameState {
    version: number;
    scenarioId: string;
    /** 游戏模式 id（旧存档没有：视为剧本的完整长度） */
    mode?: string;
    seed: number;
    rngState: number;
    turn: number;
    phase: 'playing' | 'ended';
    country: CountryStateData;
    factions: Dict<FactionState>;
    flags: Dict<number>;
    policies: Dict<ActivePolicy>;
    policyRecords: Dict<PolicyRecord>;
    modifiers: ActiveModifier[];
    opinions: OpinionModifier[];
    delayed: DelayedEntry[];
    scheduledEvents: ScheduledEvent[];
    pendingEvents: PendingEvent[];
    nextEventUid: number;
    eventLog: Dict<EventLogEntry>;
    turnActions: TurnActions;
    ledger: LedgerEntry[];
    lastLedger: LedgerEntry[];
    drivers: Dict<DriverInfo>;
    revenueBreakdown: Dict<number>;
    expenditureBreakdown: Dict<number>;
    financing: Dict<number>;
    history: TurnSnapshot[];
    newspapers: Newspaper[];
    report: MonthlyReport | null;
    crisisCounters: Dict<number>;
    warnings: CrisisWarning[];
    ending: EndingResult | null;
    stats: GameStats;
}

/* ------------------------------------------------------------------ */
/* 操作结果                                                            */
/* ------------------------------------------------------------------ */

export interface ChangeSummary { target: string; label: string; delta: number; text: string }

export interface ActionResult {
    ok: boolean;
    message: string;
    changes: ChangeSummary[];
}

export interface PolicyStatus {
    id: string;
    active: boolean;
    inEffect: boolean;
    turnsActive: number;
    canEnact: boolean;
    canRevoke: boolean;
    needsDecree: boolean;
    pcCost: number;
    reasons: string[];
    revokeReasons: string[];
    conditionExplain: ConditionExplain | null;
}

export interface OptionStatus {
    id: string;
    available: boolean;
    reasons: string[];
}
