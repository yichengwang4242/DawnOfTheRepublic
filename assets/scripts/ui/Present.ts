/**
 * Present：界面层的展示辅助（只做格式化与着色，不做任何游戏计算）。
 */
import { Color } from 'cc';
import type { GameManager } from '../core/GameManager';
import { INDICATOR_MAP } from '../core/Indicators';
import { fmtIndicator, fmtIndicatorDelta, fmtSigned, fmtMoney } from '../core/Format';
import { Theme } from './Theme';
import { moneyStep } from '../core/ScenarioTerms';

/** 上一次月末结算带来的变化（与国情报告口径一致） */
export function lastDelta(gm: GameManager, key: string): number {
    const h = gm.state.history;
    if (h.length < 2) return 0;
    const a = h[h.length - 1].values[key];
    const b = h[h.length - 2].values[key];
    if (a === undefined || b === undefined) return 0;
    return a - b;
}

export function lastFactionDelta(gm: GameManager, id: string): number {
    const h = gm.state.history;
    if (h.length < 2) return 0;
    return (h[h.length - 1].factions[id] || 0) - (h[h.length - 2].factions[id] || 0);
}

/** 变化是好是坏：true 好、false 坏、null 中性 */
export function deltaGood(key: string, d: number): boolean | null {
    const def = INDICATOR_MAP[key];
    if (!def || Math.abs(d) < 1e-9) return null;
    if (key === 'inflation' || key === 'priceLevel' || key === 'expectedInflation') return d < 0;
    if (def.higherIsBetter === null) return null;
    return (d > 0) === def.higherIsBetter;
}

export function arrow(d: number, eps = 1e-6): string {
    return d > eps ? '▲' : d < -eps ? '▼' : '—';
}

export function deltaText(key: string, d: number): string {
    const def = INDICATOR_MAP[key];
    const eps = def && def.kind === 'currency' ? moneyStep() : 0.05;
    if (Math.abs(d) < eps) return '持平';
    return arrow(d) + ' ' + fmtIndicatorDelta(key, d).replace(/^[+-]/, '');
}

export function colorFor(good: boolean | null, onDark: boolean): Color {
    if (good === null) return onDark ? Theme.textDim : Theme.textInkDim;
    if (onDark) return good ? Theme.goodOnDark : Theme.badOnDark;
    return good ? Theme.good : Theme.bad;
}

export function valueText(key: string, v: number): string {
    return fmtIndicator(key, v);
}

/** 账簿条目的变化文字 */
export function changeText(target: string, d: number): string {
    const p = target.split('.');
    if (p[0] === 'state') return fmtIndicatorDelta(p[1], d);
    return fmtSigned(d, 1);
}

export function supportLabel(v: number): string {
    if (v >= 75) return '坚定支持';
    if (v >= 60) return '支持';
    if (v >= 45) return '观望';
    if (v >= 30) return '不满';
    if (v >= 15) return '敌视';
    return '势不两立';
}

export function radicalLabel(v: number): string {
    if (v >= 75) return '极端';
    if (v >= 55) return '激进';
    if (v >= 35) return '躁动';
    return '温和';
}

export function moneyText(v: number): string {
    return fmtMoney(v);
}

export const ORIGIN_NAMES: { [k: string]: string } = {
    chain: '前因后果', scheduled: '历史日程', crisis: '紧急', random: '日常', debug: '调试',
};

export const CATEGORY_NAMES: { [k: string]: string } = {
    politics: '政治', economy: '经济', fiscal: '财政', social: '社会', military: '军事', diplomacy: '外交',
    labor: '劳工', agriculture: '农业', monetary: '货币', order: '秩序', crisis: '危机',
};
