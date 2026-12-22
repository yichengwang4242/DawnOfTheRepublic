/** 数值与日期格式化工具（纯函数） */

import { INDICATOR_MAP } from './Indicators';
import { currencyName, moneyStep } from './ScenarioTerms';

export function clamp(v: number, lo: number, hi: number): number {
    return v < lo ? lo : v > hi ? hi : v;
}

export function round(v: number, digits = 2): number {
    const f = Math.pow(10, digits);
    return Math.round(v * f) / f;
}

/** 货币：输入单位为“百万”（金马克、美元……由剧本决定） */
export function fmtMoney(m: number, withUnit = true): string {
    const sign = m < 0 ? '-' : '';
    const a = Math.abs(m);
    if (a < moneyStep()) return '0';
    let s: string;
    if (a >= 999950) s = (a / 1e6).toFixed(2) + '万亿';
    else if (a >= 9995) s = (a / 100).toFixed(0) + '亿';
    else if (a >= 99.5) s = (a / 100).toFixed(1) + '亿';
    else s = (a * 100).toFixed(0) + '万';
    return sign + s + (withUnit ? currencyName() : '');
}

export function fmtBig(v: number): string {
    const a = Math.abs(v);
    if (a >= 1e16) {
        const e = Math.floor(Math.log10(a));
        return (v / Math.pow(10, e)).toFixed(1) + '×10^' + e;
    }
    if (a >= 1e12) return (v / 1e12).toFixed(a >= 1e14 ? 0 : 1) + '万亿';
    if (a >= 1e8) return (v / 1e8).toFixed(a >= 1e10 ? 0 : 1) + '亿';
    if (a >= 1e4) return (v / 1e4).toFixed(a >= 1e6 ? 0 : 1) + '万';
    return v.toFixed(0);
}

export function annualize(monthlyPct: number): number {
    return (Math.pow(1 + monthlyPct / 100, 12) - 1) * 100;
}

export function fmtPct(v: number, digits = 1): string {
    return v.toFixed(digits) + '%';
}

export function fmtInflation(monthlyPct: number): string {
    const a = annualize(monthlyPct);
    if (Math.abs(a) >= 1000) return '每月' + monthlyPct.toFixed(0) + '%';
    return '年化' + a.toFixed(0) + '%';
}

export function fmtSigned(v: number, digits = 1): string {
    const s = v.toFixed(digits);
    return v > 0 ? '+' + s : s;
}

export function scoreLabel(v: number): string {
    if (v < 20) return '崩溃边缘';
    if (v < 35) return '危险';
    if (v < 50) return '紧张';
    if (v < 65) return '尚可';
    if (v < 80) return '良好';
    return '稳固';
}

export function relationLabel(v: number): string {
    if (v < -60) return '敌视';
    if (v < -25) return '冷淡';
    if (v < 10) return '戒备';
    if (v < 40) return '缓和';
    return '合作';
}

/** 按指标定义格式化 */
export function fmtIndicator(key: string, v: number): string {
    const d = INDICATOR_MAP[key];
    if (!d) return v.toFixed(1);
    switch (d.kind) {
        case 'currency': return fmtMoney(v);
        case 'percent': return fmtPct(v);
        case 'monthlyRate': return fmtInflation(v);
        case 'bigIndex': return fmtBig(v);
        case 'signed': return fmtSigned(v, 0);
        case 'points': return v.toFixed(0);
        case 'index': return v.toFixed(1);
        case 'score': return v.toFixed(0);
    }
    return v.toFixed(1);
}

/** 指标变化量的格式化 */
export function fmtIndicatorDelta(key: string, d: number): string {
    const def = INDICATOR_MAP[key];
    if (!def) return fmtSigned(d);
    switch (def.kind) {
        case 'currency': return (d > 0 ? '+' : d < 0 ? '-' : '') + fmtMoney(Math.abs(d), false);
        case 'percent': return fmtSigned(d, 1) + '个百分点';
        case 'monthlyRate': return fmtSigned(d, 1) + '个百分点/月';
        case 'bigIndex': return fmtSigned(d, 0);
        case 'points': return fmtSigned(d, 0);
        case 'score': case 'signed': return fmtSigned(d, 1);
        case 'index': return fmtSigned(d, 1);
    }
    return fmtSigned(d);
}

export function dateOfTurn(startYear: number, startMonth: number, turn: number): { year: number; month: number } {
    const idx = startMonth - 1 + (turn - 1);
    return { year: startYear + Math.floor(idx / 12), month: (idx % 12) + 1 };
}

export function dateLabel(year: number, month: number): string {
    return `${year}年${month}月`;
}

/** 简单模板：{key} 替换为 vars[key] */
export function fillTemplate(tpl: string, vars: { [k: string]: string | number }): string {
    return tpl.replace(/\{([a-zA-Z0-9_.]+)\}/g, (m, k) => {
        const v = vars[k];
        return v === undefined ? m : String(v);
    });
}
