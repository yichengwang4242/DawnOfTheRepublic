/**
 * EconomyView：国家经济——财政收支（上月实际 / 本月推演）、融资方式、经济指标与走势图。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { text, scroll, hotspot } from '../UIKit';
import { pageHeader, sheet, sectionTitle, para, dataRow, PAD } from './ViewKit';
import { lineChart } from '../widgets/Chart';
import { fmtMoney, fmtIndicator, fmtPct, fmtInflation, fmtBig } from '../../core/Format';
import { INDICATOR_MAP } from '../../core/Indicators';
import { lastDelta, deltaGood, colorFor, deltaText } from '../Present';
import { isSubView } from '../ViewIds';
import { revLabel, expLabel } from '../../core/EconomySystem';
import { term } from '../../core/ScenarioTerms';

const REV_KEYS = ['incomeTax', 'corporateTax', 'consumptionTax', 'stateEnterprises', 'foreignAid'];
const EXP_KEYS = ['administration', 'military', 'pensions', 'social', 'foodSubsidy', 'programs', 'interest', 'reparations'];
const FIN_LABELS: { [k: string]: string } = { credit: '中央银行信贷', bonds: '发行国债', printing: '贴现国库券（印钞）' };

const ECON_KEYS = ['industrialOutput', 'potentialOutput', 'unemployment', 'inflation', 'expectedInflation', 'priceLevel', 'wageIndex', 'moneySupply', 'currencyCredibility', 'foodSupply', 'strikeIntensity', 'reparations', 'foreignAid', 'internationalRelations'];

export class EconomyView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const c = s.country;
        const dv = gm.ctx.country.derived();
        const hh = pageHeader(parent, w, '国家经济', term('economy.unitNote', '金额单位：金马克（1913年不变价格）'), `年化通胀 ${fmtPct(dv.annualInflation, 0)}`, isSubView('economy') ? () => ui.goBack() : undefined);
        const sv = scroll(parent, 0, hh, w, h - hh, 'economy');
        const cc = sv.content;
        // 窄屏（竖屏手机）：财政与经济指标上下排列
        const single = w < 640;
        const colW = single ? w - PAD * 2 : Math.floor((w - PAD * 3) / 2);
        const lx = PAD, rx = single ? PAD : PAD * 2 + colW;
        const fc = gm.forecast();

        /* 左：财政 */
        const fs = sheet(cc, lx, 12, colW);
        const fn = fs.node;
        const iw = colW - 28;
        let y = 14;
        y = sectionTitle(fn, 14, y, iw, '财政收支', true, '每月');
        const cols = (a: string, b: string, cc2: string, bold = false, color = Theme.textInk) => [
            { text: a, w: iw * 0.46, bold, color },
            { text: b, w: iw * 0.27, align: 'right' as const, bold, color },
            { text: cc2, w: iw * 0.27, align: 'right' as const, bold, color: bold ? color : Theme.textInkDim },
        ];
        y += dataRow(fn, 14, y, iw, cols('项目', '上月实际', '本月推演', false, Theme.textInkDim));
        const hasLast = Object.keys(s.revenueBreakdown).length > 0;
        const m = (v: number | undefined) => (v === undefined ? '—' : fmtMoney(v, false));
        text(fn, 14, y, '收入', { size: Theme.fs.small, color: Theme.red, bold: true });
        y += 22;
        for (const k of REV_KEYS) {
            if (s.revenueBreakdown[k] === undefined && !(fc && fc.revenue[k] !== undefined)) continue;
            y += dataRow(fn, 14, y, iw, cols('　' + revLabel(k), hasLast ? m(s.revenueBreakdown[k]) : '—', fc ? m(fc.revenue[k]) : '—'));
        }
        const revRow = y;
        y += dataRow(fn, 14, y, iw, cols('收入合计', hasLast ? m(c.revenue) : '—', fc ? m(fc.country.revenue) : '—', true));
        ui.tooltip.bindIndicator(hotspot(fn, 10, revRow - 2, iw + 8, 24, () => {}), 'state.revenue');
        y += 6;
        text(fn, 14, y, '支出', { size: Theme.fs.small, color: Theme.red, bold: true });
        y += 22;
        for (const k of EXP_KEYS) {
            if (s.expenditureBreakdown[k] === undefined && !(fc && fc.expenditure[k] !== undefined)) continue;
            y += dataRow(fn, 14, y, iw, cols('　' + expLabel(k), hasLast ? m(s.expenditureBreakdown[k]) : '—', fc ? m(fc.expenditure[k]) : '—'));
        }
        const expRow = y;
        y += dataRow(fn, 14, y, iw, cols('支出合计', hasLast ? m(c.expenditure) : '—', fc ? m(fc.country.expenditure) : '—', true));
        ui.tooltip.bindIndicator(hotspot(fn, 10, expRow - 2, iw + 8, 24, () => {}), 'state.expenditure');
        const defLast = c.expenditure - c.revenue;
        const defFc = fc ? fc.country.expenditure - fc.country.revenue : NaN;
        const defText = (d: number) => (isFinite(d) ? (d > 0 ? '赤字 ' : '盈余 ') + fmtMoney(Math.abs(d), false) : '—');
        y += dataRow(fn, 14, y, iw, cols('收支差额', hasLast ? defText(defLast) : '—', fc ? defText(defFc) : '—', true, defLast > 0 ? Theme.bad : Theme.good));
        y += 8;
        text(fn, 14, y, '弥补方式', { size: Theme.fs.small, color: Theme.red, bold: true });
        y += 22;
        for (const k of Object.keys(FIN_LABELS)) {
            const a = s.financing[k] || 0;
            const b = fc ? fc.financing[k] || 0 : NaN;
            y += dataRow(fn, 14, y, iw, cols('　' + FIN_LABELS[k], hasLast ? m(a) : '—', fc ? m(b) : '—', false, k === 'printing' && a > 0 ? Theme.bad : Theme.textInk));
        }
        y += 8;
        const tRow = y;
        y += dataRow(fn, 14, y, iw, cols('国库余额', fmtMoney(c.treasury, false), fc ? fmtMoney(fc.country.treasury, false) : '—', true));
        ui.tooltip.bindIndicator(hotspot(fn, 10, tRow - 2, iw + 8, 24, () => {}), 'state.treasury');
        const dRow = y;
        y += dataRow(fn, 14, y, iw, cols('政府债务', fmtMoney(c.debt, false), fc ? fmtMoney(fc.country.debt, false) : '—', true));
        ui.tooltip.bindIndicator(hotspot(fn, 10, dRow - 2, iw + 8, 24, () => {}), 'state.debt');
        y += 10;
        const runway = dv.runwayMonths >= 99 ? '收支平衡或盈余' : `按当前赤字，国库约可支撑 ${Math.max(0, dv.runwayMonths).toFixed(1)} 个月`;
        y = para(fn, 14, y, iw, `${runway}；国债市场每月约可吸收 ${fmtMoney(gm.ctx.economy.bondCapacity())}，超出部分只能由中央银行贴现国库券，即印钞。`, { size: Theme.fs.small, color: Theme.textInkDim });
        y += 6;
        y = para(fn, 14, y, iw, fc ? (fc.ended ? `推演显示：本月结束后执政将告终（${fc.endingName}）。` : '“本月推演”假定本月不再采取其他行动，且不含待批公文的影响。') : '游戏已结束，无法推演。', { size: Theme.fs.tiny, color: fc && fc.ended ? Theme.bad : Theme.textInkDim, italic: true });
        y += 14;
        fs.finish(y);
        const leftBottom = 12 + y;

        /* 右：经济指标 */
        const esY = single ? leftBottom + 16 : 12;
        const es = sheet(cc, rx, esY, colW);
        const en = es.node;
        let ey = 14;
        ey = sectionTitle(en, 14, ey, iw, '经济指标', true, '点击查看成因');
        ey += dataRow(en, 14, ey, iw, [
            { text: '指标', w: iw * 0.42, color: Theme.textInkDim },
            { text: '当前', w: iw * 0.28, align: 'right', color: Theme.textInkDim },
            { text: '上月变化', w: iw * 0.30, align: 'right', color: Theme.textInkDim },
        ]);
        for (const k of ECON_KEYS) {
            const def = INDICATOR_MAP[k];
            if (!def.visible) continue;
            const v = c[k];
            const d = lastDelta(gm, k);
            const row = ey;
            let val = fmtIndicator(k, v);
            if (k === 'inflation' || k === 'expectedInflation') val = fmtInflation(v);
            ey += dataRow(en, 14, ey, iw, [
                { text: def.name, w: iw * 0.42 },
                { text: val, w: iw * 0.28, align: 'right', bold: true },
                { text: deltaText(k, d), w: iw * 0.30, align: 'right', color: colorFor(deltaGood(k, d), false) },
            ]);
            ui.tooltip.bindIndicator(hotspot(en, 10, row - 2, iw + 8, 24, () => {}), 'state.' + k);
        }
        ey += dataRow(en, 14, ey, iw, [
            { text: '实际工资指数', w: iw * 0.42 },
            { text: dv.realWage.toFixed(1), w: iw * 0.28, align: 'right', bold: true },
            { text: '名义工资 / 物价', w: iw * 0.30, align: 'right', color: Theme.textInkDim },
        ]);
        ey += dataRow(en, 14, ey, iw, [
            { text: '产出缺口', w: iw * 0.42 },
            { text: fmtPct(dv.outputGap, 1), w: iw * 0.28, align: 'right', bold: true },
            { text: '低于生产潜力', w: iw * 0.30, align: 'right', color: Theme.textInkDim },
        ]);
        ey += 10;
        ey = para(en, 14, ey, iw, term('economy.indexNote', '通货膨胀以月率表示（括号内为年化）。物价、货币与工资指数以 1919 年 1 月为 100。'), { size: Theme.fs.tiny, color: Theme.textInkDim, italic: true });
        ey += 14;
        es.finish(ey);
        const rightBottom = esY + ey;

        /* 下：走势图 */
        let cy = Math.max(leftBottom, rightBottom) + 16;
        const hist = s.history;
        const xl = hist.map(hh2 => `${hh2.year}.${hh2.month}`);
        const series = (k: string) => hist.map(hh2 => hh2.values[k]);
        const charts: { key: string; title: string; fmt: (v: number) => string; color?: any; ref?: number }[] = [
            { key: 'inflation', title: '通货膨胀率（月）', fmt: (v) => fmtPct(v, 1), color: Theme.red, ref: 0 },
            { key: 'unemployment', title: '失业率', fmt: (v) => fmtPct(v, 1), color: Theme.green },
            { key: 'industrialOutput', title: '工业生产指数', fmt: (v) => v.toFixed(0), color: Theme.copper },
            { key: 'treasury', title: '国库余额', fmt: (v) => fmtMoney(v, false), color: Theme.ink },
            { key: 'realWage', title: '实际工资指数', fmt: (v) => v.toFixed(0), color: Theme.green },
            { key: 'priceLevel', title: '物价指数', fmt: (v) => fmtBig(v), color: Theme.red },
        ];
        const sh2 = sheet(cc, lx, cy, w - PAD * 2);
        const sn = sh2.node;
        let sy = 14;
        sy = sectionTitle(sn, 14, sy, w - PAD * 2 - 28, '经济走势', true, `${hist.length - 1} 个月的记录`);
        const inner = w - PAD * 2 - 28;
        const ncol = inner >= 760 ? 3 : inner >= 520 ? 2 : 1;
        const cwid = Math.floor((inner - 12 * (ncol - 1)) / ncol);
        const chH = ncol === 1 ? 170 : 150;
        charts.forEach((ch, i) => {
            const col = i % ncol, row = Math.floor(i / ncol);
            lineChart(sn, 14 + col * (cwid + 12), sy + row * (chH + 12), cwid, chH, series(ch.key), { title: ch.title, format: ch.fmt, color: ch.color, xLabels: xl, ref: ch.ref });
        });
        sy += Math.ceil(charts.length / ncol) * (chH + 12) + 6;
        sh2.finish(sy);
        cy += sy + 16;
        sv.setContentHeight(cy);
    }
}
