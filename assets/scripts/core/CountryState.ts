/**
 * 国家状态：初始化与派生指标计算。
 * 状态数值本身保存在 GameState.country 中；任何修改都必须经过 EffectSystem.change。
 */
import type { CountryStateData, Dict, Scenario } from './types';
import type { GameContext } from './GameContext';
import { INDICATORS } from './Indicators';
import { annualize, clamp } from './Format';

const DEFAULT_COUNTRY: CountryStateData = {
    treasury: 1500,
    debt: 40000,
    revenue: 400,
    expenditure: 600,
    industrialOutput: 45,
    potentialOutput: 70,
    unemployment: 8,
    inflation: 3.5,
    expectedInflation: 3.5,
    priceLevel: 100,
    wageIndex: 100,
    realMoney: 6000,
    moneyDemandBase: 0,
    moneySupply: 100,
    currencyCredibility: 60,
    foodSupply: 80,
    reparations: 0,
    strikeIntensity: 20,
    demobilization: 3,
    recovery: 0,
    stability: 40,
    legitimacy: 50,
    adminCapacity: 55,
    internationalRelations: -60,
    politicalCapital: 6,
    parliamentSupport: 76,
    democraticNorms: 45,
    challenger: 0,
    violence: 0,
    conspiracy: 0,
};

/** 旧存档缺少后来新增的指标时，用默认值补齐 */
export function fillCountryDefaults(c: CountryStateData): void {
    for (const k of Object.keys(DEFAULT_COUNTRY)) if (c[k] === undefined) c[k] = DEFAULT_COUNTRY[k];
}

export function createInitialCountry(scenario: Scenario): CountryStateData {
    const c: CountryStateData = { ...DEFAULT_COUNTRY };
    const init = scenario.meta.initialState;
    for (const k of Object.keys(init)) c[k] = init[k];
    return c;
}

export interface Derived {
    realWage: number;
    deficit: number;
    deficitRatio: number;
    annualInflation: number;
    runwayMonths: number;
    popularSupport: number;
    powerSupport: number;
    powerRadicalism: number;
    coupRisk: number;
    debtToRevenue: number;
    outputGap: number;
    efficiency: number;
    maxReforms: number;
    printed: number;
    bonds: number;
    [key: string]: number;
}

export class CountryState {
    constructor(private ctx: GameContext) {}

    get data(): CountryStateData {
        return this.ctx.state.country;
    }

    /** 剧本慢变量的反馈之和（见 DynamicFeed）；稳定度等的逐项构成在 PoliticsSystem.feeds */
    private dynamicFeed(into: string): number {
        let t = 0;
        for (const d of this.ctx.scenario.meta.dynamics || []) {
            for (const f of d.feeds || []) {
                if (f.into !== into) continue;
                t += clamp(f.weight * ((this.data[d.target.split('.')[1]] || 0) - (f.ref ?? 0)), f.min ?? -100, f.max ?? 100);
            }
        }
        return t;
    }

    /** 派生指标 */
    derived(): Derived {
        const s = this.ctx.state;
        const c = s.country;
        const facs = this.ctx.scenario.factions;
        let popW = 0, popS = 0, powW = 0, powS = 0, powR = 0;
        for (const f of facs) {
            const st = s.factions[f.id];
            popW += f.populationShare;
            popS += f.populationShare * st.support;
            const w = st.influence * st.organization;
            powW += w;
            powS += w * st.support;
            powR += w * st.radicalism;
        }
        const deficit = c.expenditure - c.revenue;
        const officers = this.ctx.role('military');
        let coupRisk = 0;
        if (officers) {
            coupRisk = clamp(((60 - officers.support) * 0.9 + (officers.radicalism - 30) * 0.8) * (officers.organization / 80) * (0.6 + officers.influence / 150)
                + (50 - c.stability) * 0.3, 0, 100);
        }
        // 事件与政策对政变风险的直接影响（lever.coupRisk）。不经过 computeLevers：它依赖本函数的效率值
        const extra: { [k: string]: number } = {};
        for (const id of Object.keys(s.policies)) {
            const def = this.ctx.scenario.policyMap[id];
            const v = s.turn >= s.policies[id].inEffectFrom && def && def.levers ? def.levers['coupRisk'] : 0;
            if (v) extra['coupRisk'] = (extra['coupRisk'] || 0) + v;
        }
        this.ctx.effects.modifierLevers(extra);
        if (extra['coupRisk']) coupRisk = clamp(coupRisk + extra['coupRisk'], 0, 100);
        coupRisk = clamp(coupRisk + this.dynamicFeed('coupRisk'), 0, 100);
        const bureaucrats = this.ctx.role('bureaucracy');
        const efficiency = clamp(0.45 + 0.35 * c.adminCapacity / 100 + 0.2 * (bureaucrats ? bureaucrats.support : 50) / 100, 0.3, 1.0);
        const maxReforms = this.ctx.scenario.meta.politics.baseReformsPerTurn + (c.adminCapacity >= 40 ? 1 : 0) + (c.adminCapacity >= 75 ? 1 : 0);
        return {
            realWage: c.wageIndex / c.priceLevel * 100,
            deficit,
            deficitRatio: deficit / Math.max(1, c.revenue),
            annualInflation: annualize(c.inflation),
            runwayMonths: deficit > 0 ? c.treasury / deficit : 99,
            popularSupport: popW > 0 ? popS / popW : 50,
            powerSupport: powW > 0 ? powS / powW : 50,
            powerRadicalism: powW > 0 ? powR / powW : 30,
            coupRisk,
            debtToRevenue: c.debt / Math.max(1, c.revenue * 12),
            outputGap: (c.potentialOutput - c.industrialOutput) / Math.max(1, c.potentialOutput) * 100,
            efficiency,
            maxReforms,
            printed: (s.financing.printing || 0) + (s.financing.credit || 0),
            bonds: s.financing.bonds || 0,
        };
    }

    /** 历史快照所需的关键数值 */
    snapshotValues(): Dict<number> {
        const c = this.data;
        const out: Dict<number> = {};
        for (const d of INDICATORS) {
            if (d.visible) out[d.key] = c[d.key];
        }
        const dv = this.derived();
        out.realWage = dv.realWage;
        out.deficit = dv.deficit;
        out.annualInflation = dv.annualInflation;
        return out;
    }
}
