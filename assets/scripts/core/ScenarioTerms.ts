/**
 * ScenarioTerms：同一套引擎服务不同剧本（魏玛、韩国……）。
 * 界面与经济解释里随剧本变化的文字（职务名称、收支项目、货币单位）以及指标的名称、单位、说明，
 * 都由剧本的 terms / indicatorOverrides 提供；没有提供时用引擎默认值（即魏玛剧本的写法）。
 *
 * 一次只有一个剧本处于活动状态：创建 GameContext 时调用 activateScenario。
 */
import { INDICATORS, IndicatorDef } from './Indicators';
import type { ScenarioMeta, Dict } from './types';

const BASE: Dict<IndicatorDef> = {};
for (const d of INDICATORS) BASE[d.key] = Object.assign({}, d);

let terms: Dict<string> = {};
let currency = '金马克';
let step = 0.5;
let activeId = '';

export function activateScenario(meta: ScenarioMeta): void {
    if (activeId === meta.id) return;
    activeId = meta.id;
    terms = meta.terms || {};
    currency = meta.currencyName || '金马克';
    step = (meta.economy && meta.economy.moneyStep) || 0.5;
    const ov = meta.indicatorOverrides || {};
    for (const d of INDICATORS) {
        Object.assign(d, BASE[d.key], ov[d.key] || {});
        d.unit = d.unit.replace('{currency}', currency);
        d.description = d.description.replace(/\{currency\}/g, currency);
    }
}

/** 剧本术语；没有提供时用 fallback */
export function term(key: string, fallback: string): string {
    const v = terms[key];
    return v !== undefined ? v : fallback;
}

/** 金额单位（如“金马克”“美元”） */
export function currencyName(): string {
    return currency;
}

/** 值得显示的最小金额（百万），默认 0.5 */
export function moneyStep(): number {
    return step;
}
