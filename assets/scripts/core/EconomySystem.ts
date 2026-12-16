/**
 * EconomySystem：月度经济模拟。所有金额单位为“百万金马克/月”（不变价格）。
 *
 * 1. 财政：税基由产出、就业与实际工资决定；征收效率取决于行政能力，并受通胀侵蚀（坦齐效应）。
 * 2. 融资：赤字先消耗国库；低于安全线时发行国债（容量取决于货币信用、国际关系与合法性），
 *    其余由中央银行贴现国库券——即印钞。
 * 3. 货币与通胀：卡甘式实际货币需求。通胀预期上升 → 公众抛售纸币 → 实际货币存量下降 →
 *    同样的印钞量带来更高的通胀。赤字超过可征收的铸币税上限时会出现恶性通胀。
 * 4. 产出：潜在产出 × 产能利用率（转产进度、政府需求、投资信心、实际工资、出口、粮食、赔款、罢工）。
 * 5. 失业：奥肯法则 + 复员压力 + 政策直接就业。
 * 6. 粮食：农业产出 × 农民配合度 + 季节 + 封锁 + 进口 + 价格管制。
 *
 * 渐进调整类变量（失业、产出、粮食……）会把“目标水平的构成因素”写入 state.drivers，供界面解释。
 */
import type { GameContext } from './GameContext';
import type { Dict } from './types';
import { clamp } from './Format';
import { term } from './ScenarioTerms';

/** 收支项目名称（剧本可用 terms 的 rev.* / exp.* 改写） */
const REV_DEFAULT: Dict<string> = { incomeTax: '个人所得税', corporateTax: '企业税', consumptionTax: '消费税与关税', stateEnterprises: '国有铁路与邮政', foreignAid: '外国援助' };
const EXP_DEFAULT: Dict<string> = {
    administration: '行政开支', military: '军费', pensions: '战争抚恤与退伍安置', social: '社会救济',
    foodSubsidy: '粮食补贴', programs: '政策项目', interest: '国债利息', reparations: '战争赔款',
};
export function revLabel(k: string): string { return term('rev.' + k, REV_DEFAULT[k] || k); }
export function expLabel(k: string): string { return term('exp.' + k, EXP_DEFAULT[k] || k); }

/** 解释项：剧本把某项的名称设为空字符串时，该项不显示（数值也不计入） */
function comps(list: [string, string, number][]): { label: string; value: number }[] {
    const out: { label: string; value: number }[] = [];
    for (const [key, fallback, value] of list) {
        const label = term(key, fallback);
        if (label) out.push({ label, value });
    }
    return out;
}

const SEASON: { [m: number]: number } = { 1: -5, 2: -5, 3: -4, 4: -2, 5: -1, 6: 0, 7: 1, 8: 5, 9: 6, 10: 4, 11: 0, 12: -4 };

export class EconomySystem {
    constructor(private ctx: GameContext) {}

    private L(levers: Dict<number>, k: string): number {
        return levers[k] || 0;
    }

    /** 本月预计国债发行能力 */
    bondCapacity(): number {
        const c = this.ctx.state.country;
        const p = this.ctx.scenario.meta.economy;
        const levers = this.ctx.policies.computeLevers();
        return Math.max(0, p.bondCapacityBase * (c.currencyCredibility / 100)
            * clamp(1 + c.internationalRelations / 250, 0.4, 1.4)
            * clamp(c.legitimacy / 55, 0.4, 1.3) + this.L(levers, 'foreignLoans'));
    }

    /** 初始化货币需求基数，使开局时实际货币存量处于均衡 */
    calibrate(): void {
        const c = this.ctx.state.country;
        const p = this.ctx.scenario.meta.economy;
        const f = Math.exp(-p.moneyDemandElasticity * c.expectedInflation / 100)
            * (0.55 + 0.45 * c.currencyCredibility / 100)
            * Math.pow(c.industrialOutput / p.refOutput, 0.3);
        c.moneyDemandBase = c.realMoney / f;
    }

    step(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const c = s.country;
        const p = ctx.scenario.meta.economy;
        const fx = ctx.effects;
        const levers = ctx.policies.computeLevers();
        const L = (k: string) => this.L(levers, k);
        const month = ctx.date.month;
        const ms = p.moneyScale || 1;
        const piPrev = c.inflation / 100;
        const realWage = c.wageIndex / c.priceLevel * 100;
        const realWageF = clamp(realWage / 100, 0.4, 1.6);

        /* ---------- 1. 财政收入 ---------- */
        const employment = 1 - c.unemployment / 100;
        const outputRatio = Math.max(0.05, c.industrialOutput / p.refOutput);
        const bRole = ctx.role('bureaucracy');
        const bureaucrats = bRole ? bRole.support : 50;
        const collection = (0.5 + 0.5 * c.adminCapacity / 100) * (0.85 + 0.15 * bureaucrats / 100);
        const tanzi = 1 / Math.pow(1 + Math.max(0, piPrev), p.taxLagMonths);
        const eff = collection * tanzi;
        const incomeRate = Math.max(0, p.incomeTaxRate + L('incomeTaxRate'));
        const corpRate = Math.max(0, p.corporateTaxRate + L('corporateTaxRate'));
        const consRate = Math.max(0, p.consumptionTaxRate + L('consumptionTaxRate'));
        const rev: Dict<number> = {
            incomeTax: incomeRate * p.wageBase * Math.pow(outputRatio, 0.5) * (employment / 0.92) * realWageF * eff,
            corporateTax: corpRate * p.profitBase * Math.pow(outputRatio, 1.0) * eff * (1 - c.strikeIntensity / 200),
            consumptionTax: consRate * p.consumptionBase * Math.pow(outputRatio, 0.6) * (0.7 + 0.3 * realWageF) * eff,
            stateEnterprises: p.stateEnterpriseBase - 1.0 * ms * c.strikeIntensity + L('enterpriseIncome'),
        };
        const aid = Math.max(0, (c.foreignAid || 0) + L('foreignAid'));
        if (aid > 0 || p.aidFoodFactor !== undefined) rev.foreignAid = aid;

        /* ---------- 2. 财政支出 ---------- */
        const exp: Dict<number> = {
            administration: Math.max(40 * ms, p.adminSpending + L('spending.admin')),
            military: Math.max(20 * ms, p.militarySpending + L('spending.military')),
            pensions: Math.max(0, p.pensionSpending + L('spending.pensions')),
            social: Math.max(0, p.socialBaseSpending + L('spending.social') + L('spending.reliefPerPoint') * c.unemployment),
            foodSubsidy: Math.max(0, p.foodSubsidy + L('spending.foodSubsidy')),
            programs: Math.max(0, L('spending.publicWorks') + L('spending.subsidies') + L('spending.landReform') + L('spending.diplomacy') + L('spending.other')),
            interest: c.debt * p.interestRateAnnual / 12,
            reparations: c.reparations,
        };
        if (!c.reparations && term('exp.reparations', '战争赔款') === '') delete exp.reparations;

        let revenue = 0;
        for (const k of Object.keys(rev)) {
            rev[k] = Math.max(k === 'stateEnterprises' ? -200 * ms : 0, rev[k]);
            revenue += rev[k];
            fx.add('state.treasury', rev[k], 'economy:revenue:' + k, revLabel(k));
        }
        let expenditure = 0;
        for (const k of Object.keys(exp)) {
            expenditure += exp[k];
            fx.add('state.treasury', -exp[k], 'economy:expenditure:' + k, expLabel(k));
        }
        fx.set('state.revenue', revenue, 'economy:budget', '本月财政收入');
        fx.set('state.expenditure', expenditure, 'economy:budget', '本月财政支出');
        s.revenueBreakdown = rev;
        s.expenditureBreakdown = exp;

        /* ---------- 3. 融资 ---------- */
        const fin: Dict<number> = { credit: 0, bonds: 0, printing: 0 };
        const credit = Math.max(0, L('moneyCredit'));
        if (credit > 0) {
            fx.add('state.treasury', credit, 'economy:financing:credit', '中央银行信贷（扩大货币发行）');
            fx.add('state.debt', credit, 'economy:financing:credit', '中央银行信贷');
            fin.credit = credit;
        }
        if (c.treasury < p.treasuryFloor) {
            const need = p.treasuryFloor - c.treasury;
            const bonds = Math.min(need, this.bondCapacity());
            const printing = need - bonds;
            if (bonds > 0) {
                fx.add('state.treasury', bonds, 'economy:financing:bonds', '发行国债');
                fx.add('state.debt', bonds, 'economy:financing:bonds', '发行国债');
            }
            if (printing > 0) {
                fx.add('state.treasury', printing, 'economy:financing:printing', '中央银行贴现国库券（印钞）');
                fx.add('state.debt', printing, 'economy:financing:printing', '浮动债务（国库券）');
            }
            fin.bonds = bonds;
            fin.printing = printing;
        }
        s.financing = fin;
        s.stats.moneyPrinted += fin.credit + fin.printing;
        s.stats.bondsIssued += fin.bonds;
        const printed = fin.credit + fin.printing;

        /* ---------- 4. 货币与通胀 ---------- */
        const mPrev = c.realMoney;
        const mu = p.baseMoneyGrowth + printed / Math.max(30 * ms, mPrev);
        const mTarget = c.moneyDemandBase * Math.exp(-p.moneyDemandElasticity * c.expectedInflation / 100)
            * (0.55 + 0.45 * c.currencyCredibility / 100) * Math.pow(outputRatio, 0.3);
        const mNew = Math.max(30 * ms, mPrev + p.moneyAdjustSpeed * (mTarget - mPrev));
        let piMoney = (1 + mu) * mPrev / mNew - 1;
        let muEff = mu;
        if (piMoney < -0.005) {
            // 公众愿意持有更多货币时，中央银行按需投放（再货币化），物价不会大幅下跌
            piMoney = -0.005;
            muEff = (1 + piMoney) * mNew / mPrev - 1;
        }
        const piComps = comps([
            ['pi.money', '货币增发', mu * 100],
            ['pi.demand', '货币需求变化（抛售/囤积纸币）', (piMoney - mu) * 100],
            ['pi.food', '粮食短缺', 0.08 * Math.max(0, 95 - c.foodSupply)],
            ['pi.reparations', '赔款外汇转移', 0.6 * c.reparations / 100],
            ['pi.wages', '工资成本推动', 0.15 * Math.max(0, (c.strikeIntensity - 15)) / 10],
            ['pi.policy', '政策直接影响', L('inflation')],
        ]);
        let piPct = 0;
        for (const x of piComps) piPct += x.value;
        piPct = clamp(piPct, -3, 300);
        s.drivers['state.inflation'] = { target: piPct, components: piComps };
        fx.set('state.inflation', piPct, 'economy:inflation', '货币与物价');
        const pi = c.inflation / 100;
        fx.set('state.realMoney', mNew, 'economy:money', '实际货币需求');
        fx.change('state.moneySupply', 'mul', 1 + muEff, 'economy:money', '货币增发');
        fx.change('state.priceLevel', 'mul', 1 + pi, 'economy:inflation', '物价上涨');
        // 通胀预期（适应性预期，信用越低调整越快）
        const expSpeed = 0.15 + 0.25 * (1 - c.currencyCredibility / 100);
        fx.add('state.expectedInflation', expSpeed * (c.inflation - c.expectedInflation), 'economy:expectations', '通胀预期调整');
        // 货币信用
        const credComps = [
            { label: '基准', value: 75 },
            { label: '通胀', value: -Math.min(55, 1.6 * Math.max(0, c.inflation - 1)) },
            { label: '印钞融资', value: -Math.min(35, 0.08 * printed / ms) },
            { label: '财政赤字', value: -Math.min(20, 0.03 * Math.max(0, expenditure - revenue) / ms) },
        ];
        let credTarget = 0;
        for (const x of credComps) credTarget += x.value;
        credTarget = clamp(credTarget, 0, 100);
        s.drivers['state.currencyCredibility'] = { target: credTarget, components: credComps };
        fx.add('state.currencyCredibility', 0.1 * (credTarget - c.currencyCredibility), 'economy:credibility', '市场信心调整');
        if (L('credibility')) fx.add('state.currencyCredibility', L('credibility'), 'policy:levers', '政策影响');
        // 通胀稀释以本币计价的旧债
        if (pi > 0) fx.change('state.debt', 'mul', 1 / (1 + pi), 'economy:debtErosion', '通胀稀释旧债');

        /* ---------- 5. 工资 ---------- */
        const workers = ctx.role('labor');
        const indexation = clamp(0.45 + 0.35 * (workers ? workers.organization : 50) / 100 + L('wageIndexation'), 0.2, 0.98);
        const wageGrowth = indexation * (0.6 * piPrev + 0.4 * pi) + 0.0004 * c.strikeIntensity + L('wageGrowth');
        fx.change('state.wageIndex', 'mul', 1 + wageGrowth, 'economy:wages', '工资调整');

        /* ---------- 6. 产出 ---------- */
        const capital = ctx.role('capital');
        const ind = capital ? capital.support : 50;
        const stabF = clamp(c.stability / 55, 0.2, 1.3);
        fx.add('state.recovery', 0.025 * stabF * (1 - c.recovery), 'economy:recovery', term('util.recovery', '战后转产进度'));
        const ypGrowth = p.potentialRecovery * (p.potentialMax - c.potentialOutput) * clamp(c.stability / 55, 0.3, 1.2)
            + L('potentialGrowth') + 0.06 * (ind - 50) / 50 - 0.02 * Math.max(0, c.inflation - 10);
        fx.add('state.potentialOutput', ypGrowth, 'economy:potential', '投资与产能恢复');
        const stimulus = L('spending.publicWorks') + 0.6 * L('spending.subsidies') + 0.5 * L('spending.military') + 0.3 * L('spending.reliefPerPoint') * c.unemployment;
        const utilComps = comps([
            ['util.recovery', '战后转产进度', 0.72 + 0.22 * c.recovery],
            ['util.government', '政府需求', 0.0005 * stimulus / ms],
            ['util.policy', '政策直接影响', L('demand')],
            ['util.investment', '投资信心', 0.08 * (ind - 50) / 50 + 0.05 * L('investment')],
            ['util.consumption', '居民消费（实际工资）', 0.10 * clamp((realWage - 100) / 100, -0.3, 0.2)],
            ['util.export', '出口（国际关系）', 0.0004 * c.internationalRelations + L('export')],
            ['util.exportFx', '出口（马克贬值）', 0.05 * clamp((c.inflation - 1) / 4, 0, 1)],
            ['util.aid', '援助物资与原料进口', (p.aidOutputFactor || 0) * aid],
            ['util.hyperinflation', '恶性通胀混乱', -0.004 * Math.max(0, c.inflation - 10)],
            ['util.food', '粮食短缺', -0.003 * Math.max(0, 85 - c.foodSupply)],
            ['util.reparations', '赔款外流', -0.00015 * c.reparations],
        ]).filter(x => x.value !== 0 || x.label !== term('util.aid', '援助物资与原料进口'));
        let util = 0;
        for (const x of utilComps) util += x.value;
        util = clamp(util, 0.25, 1.02);
        const strikeF = 1 - 0.5 * c.strikeIntensity / 100;
        const yTarget = c.potentialOutput * util * strikeF;
        const yComps = utilComps.map(x => ({ label: x.label, value: x.value * c.potentialOutput * strikeF }));
        yComps.push({ label: '罢工损失', value: -c.potentialOutput * util * (1 - strikeF) });
        s.drivers['state.industrialOutput'] = { target: yTarget, components: yComps };
        fx.add('state.industrialOutput', 0.3 * (yTarget - c.industrialOutput), 'economy:output', '生产调整');

        /* ---------- 7. 失业 ---------- */
        const gap = Math.max(-0.2, (c.potentialOutput - c.industrialOutput) / c.potentialOutput);
        const uComps = comps([
            ['u.structural', '结构性失业', p.naturalUnemployment],
            ['u.gap', '产出缺口', p.okunCoefficient * gap],
            ['u.demob', '未安置的复员士兵', c.demobilization],
            ['u.policy', '政策直接就业', L('jobs')],
        ]);
        let uTarget = 0;
        for (const x of uComps) uTarget += x.value;
        uTarget = clamp(uTarget, 0.5, 45);
        s.drivers['state.unemployment'] = { target: uTarget, components: uComps };
        fx.add('state.unemployment', 0.3 * (uTarget - c.unemployment), 'economy:unemployment', '劳动力市场调整');
        fx.change('state.demobilization', 'mul', 0.9, 'economy:demobilization', '复员士兵逐步就业');

        /* ---------- 8. 粮食 ---------- */
        const farmers = ctx.role('agrarian');
        const fs = farmers ? farmers.support : 50;
        const controls = L('priceControl') > 0;
        const season = p.season && p.season.length === 12 ? p.season[month - 1] : SEASON[month] || 0;
        const foodComps = comps([
            ['food.domestic', '国内农业产出', p.foodBase * (0.85 + 0.25 * fs / 100)],
            ['food.season', '季节', season],
            ['food.blockade', '协约国封锁', (s.flags['blockade'] || 0) > 0 ? -12 : 0],
            ['food.import', '进口（国际关系）', 0.06 * c.internationalRelations],
            ['food.aid', '援助粮', (p.aidFoodFactor || 0) * aid],
            ['food.policy', '政策与临时措施', L('food')],
            ['food.hoarding', '农民囤粮抵制管制', controls ? -0.25 * Math.max(0, 55 - fs) : 0],
            ['food.paperMoney', '农民拒收贬值纸币', -0.5 * Math.max(0, c.inflation - 15)],
        ]).filter(x => x.value !== 0 || x.label !== term('food.aid', '援助粮'));
        let foodTarget = 0;
        for (const x of foodComps) foodTarget += x.value;
        foodTarget = clamp(foodTarget, 20, 130);
        s.drivers['state.foodSupply'] = { target: foodTarget, components: foodComps };
        fx.add('state.foodSupply', 0.4 * (foodTarget - c.foodSupply), 'economy:food', '粮食市场调整');

        /* ---------- 9. 国际关系 ---------- */
        fx.add('state.internationalRelations', 0.03 * (p.intlEquilibrium - c.internationalRelations), 'economy:intl', '国际局势缓慢变化');
        if (L('intl')) fx.add('state.internationalRelations', L('intl'), 'policy:levers', '外交努力');

        /* ---------- 10. 外国援助的长期趋势 ---------- */
        const floor = p.aidFloor || 0;
        if (p.aidTrend && c.foreignAid > floor) {
            fx.add('state.foreignAid', Math.max(p.aidTrend, floor - c.foreignAid), 'economy:aid', term('aid.trend', '援助逐年变化'));
        }
    }
}
