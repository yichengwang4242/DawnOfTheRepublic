/**
 * TopBar：顶栏——年月、回合、国库、稳定、剧本重点、合法性、政治资本。
 * 每个指标都可悬停 / 点按查看影响因素。
 */
import { Node, Color } from 'cc';
import type { Paint } from '../UIKit';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { clearChildren, drawRect, text, hotspot, button, makeNode, paintOf, textWidth } from '../UIKit';
import { lastDelta, deltaGood, colorFor, arrow, valueText } from '../Present';
import { INDICATOR_MAP } from '../../core/Indicators';
import { LAYOUT } from '../ViewIds';
import { fmtIndicatorDelta } from '../../core/Format';
import { currencyName, moneyStep } from '../../core/ScenarioTerms';

function topKeys(s: import('../../core/types').GameState): string[] {
    const focus = s.scenarioId === 'france1848'
        ? (s.flags.prince_return && s.turn <= 10 ? 'challenger' : 'parliamentSupport')
        : s.scenarioId === 'korea1960' ? 'unemployment'
        : s.scenarioId === 'colombia1948' ? 'violence'
        : s.scenarioId === 'mexico1911' ? 'conspiracy' : 'inflation';
    return ['treasury', 'stability', focus, 'legitimacy', 'politicalCapital'];
}

export class TopBar {
    private node: Node | null = null;
    private w = 0;
    private h = 0;

    constructor(private ui: UIManager) {}

    build(node: Node, w: number, h: number): void {
        this.node = node;
        this.w = w;
        this.h = h;
        this.update();
    }

    update(): void {
        const node = this.node;
        const gm = this.ui.gm;
        if (!node || !node.isValid || !gm) return;
        clearChildren(node);
        const w = this.w, h = this.h;
        const g = paintOf(makeNode('bg', node, 0, 0, w, h));
        drawRect(g, 0, 0, w, h, Theme.ink, null);
        drawRect(g, 0, h - 2, w, 2, Theme.copper, null);
        drawRect(g, 0, h - 5, w, 1, Theme.deskLine, null);
        if (LAYOUT.portrait) {
            this.updatePortrait(node, g);
            return;
        }
        if (LAYOUT.compact) {
            this.updateCompact(node, g);
            return;
        }

        const sc = gm.scenario.meta;
        // Fixed width so a longer (English) title shrinks instead of running into the date.
        text(node, 16, 8, sc.name, { size: Theme.fs.h3, color: Theme.copperLight, bold: true, width: 146, wrap: false, shrink: true, height: 24 });
        text(node, 16, 32, gm.ctx.mode.subtitle || sc.subtitle, { size: Theme.fs.tiny, color: Theme.textDim, width: 146, wrap: false, shrink: true, height: 16 });

        // 日期与回合
        const d = gm.ctx.date;
        const s = gm.state;
        const keys = topKeys(s);
        const dx = 176;
        drawRect(g, dx - 14, 10, 1, h - 22, Theme.deskLine, null);
        text(node, dx, 6, `${d.year}年${d.month}月`, { size: Theme.fs.h2, color: Theme.paper, bold: true });
        text(node, dx, 34, `第 ${s.turn} / ${gm.maxTurns} 回合`, { size: Theme.fs.tiny, color: Theme.textDim });

        // 指标
        const menuW = 84;
        const x0 = dx + 140;
        const avail = w - x0 - menuW - 20;
        const cw = avail / keys.length;
        this.ui.guide.anchor('stats', makeNode('stats', node, x0 - 10, 4, avail, h - 10));
        keys.forEach((k, i) => {
            const x = x0 + i * cw;
            drawRect(g, x - 10, 10, 1, h - 22, Theme.deskLine, null);
            const def = INDICATOR_MAP[k];
            const v = s.country[k];
            text(node, x, 6, def.name, { size: Theme.fs.tiny, color: Theme.textDim, width: cw - 16, wrap: false });
            let valStr = valueText(k, v);
            if (k === 'politicalCapital') valStr = `${v.toFixed(0)} 点`;
            const vt = text(node, x, 22, valStr, { size: Theme.fs.h3, color: Theme.paper, bold: true, width: cw - 16, wrap: false, shrink: true, height: 26 });
            let sub = '';
            let subColor = Theme.textDim;
            if (k === 'politicalCapital') {
                sub = `下月 +${gm.ctx.politics.pcIncomePreview()}`;
                subColor = Theme.goodOnDark;
            } else {
                const dd = lastDelta(gm, k);
                const good = deltaGood(k, dd);
                if (Math.abs(dd) > (def.kind === 'currency' ? moneyStep() : 0.05)) {
                    sub = arrow(dd) + fmtIndicatorDelta(k, dd).replace(/^[+-]/, '').replace('个百分点/月', '').replace('个百分点', '');
                    subColor = colorFor(good, true);
                }
            }
            if (sub) text(node, x + 64, 6, sub, { size: Theme.fs.tiny, color: subColor, width: Math.max(20, cw - 80), align: 'right', wrap: false, shrink: true, height: 16 });
            const hs = hotspot(node, x - 8, 4, cw - 4, h - 10, () => {});
            this.ui.tooltip.bindIndicator(hs, 'state.' + k);
            this.ui.guide.anchor('stat.' + k, hs);
        });

        button(node, w - menuW - 12, 12, menuW, h - 26, '菜  单', () => this.ui.openMenu(), { kind: 'quiet', size: Theme.fs.small });
    }

    /** 手机：去掉剧本名，只留日期、五个关键数字（短名）和菜单 */
    private updateCompact(node: Node, g: Paint): void {
        const gm = this.ui.gm!;
        const w = this.w, h = this.h;
        const s = gm.state;
        const keys = topKeys(s);
        const d = gm.ctx.date;
        const x0 = LAYOUT.padL + 10;
        const dateW = 92;
        text(node, x0, 3, `${d.year}年${d.month}月`, { size: Theme.fs.h3, color: Theme.paper, bold: true, width: dateW, wrap: false, shrink: true, height: 24 });
        text(node, x0, 25, `${s.turn} / ${gm.maxTurns} 回合`, { size: Theme.fs.tiny, color: Theme.textDim, width: dateW, wrap: false, shrink: true, height: 16 });

        const menuW = 52;
        const xs = x0 + dateW + 8;
        const avail = w - xs - menuW - LAYOUT.padR - 12;
        const cw = avail / keys.length;
        this.ui.guide.anchor('stats', makeNode('stats', node, xs, 0, avail, h - 4));
        keys.forEach((k, i) => {
            const x = xs + i * cw;
            drawRect(g, x, 7, 1, h - 16, Theme.deskLine, null);
            const def = INDICATOR_MAP[k];
            const v = s.country[k];
            const tx = x + 8;
            const tw = cw - 12;
            // 顶栏空间有限：金额省去货币单位，通胀省去“年化”（标签与提示中有说明）
            let valStr = valueText(k, v).replace(currencyName(), '').replace('年化', '');
            if (k === 'politicalCapital') valStr = `${v.toFixed(0)} 点`;
            let sub = '';
            let subColor = Theme.textDim;
            if (k === 'politicalCapital') {
                sub = `+${gm.ctx.politics.pcIncomePreview()}`;
                subColor = Theme.goodOnDark;
            } else {
                const dd = lastDelta(gm, k);
                if (Math.abs(dd) > (def.kind === 'currency' ? moneyStep() : 0.05)) {
                    sub = arrow(dd);
                    subColor = colorFor(deltaGood(k, dd), true);
                }
            }
            TopBar.cell(node, tx, 3, tw, 16, def.short || def.name, valStr, sub, subColor);
            const hs = hotspot(node, x + 1, 0, cw - 2, h - 4, () => {});
            this.ui.tooltip.bindIndicator(hs, 'state.' + k);
            this.ui.guide.anchor('stat.' + k, hs);
        });

        button(node, w - LAYOUT.padR - menuW - 6, 6, menuW, h - 14, '菜单', () => this.ui.openMenu(), { kind: 'quiet', size: Theme.fs.small });
    }

    /**
     * 竖屏：两行。第一行日期、回合与菜单；第二行五个关键数字平铺整行（短名、无单位）。
     * 状态栏 / 刘海区域（padT）只铺底色。
     */
    /**
     * 手机顶栏的一格：标签、数值，以及本月变化（政治资本的 +n 或箭头）。
     * 按估算的文字宽度排版：变化提示优先跟在标签后，放不下就跟在数值后，再放不下才压缩标签。
     */
    private static cell(node: Node, tx: number, y: number, tw: number, labH: number, label: string, valStr: string, sub: string, subColor: Color): void {
        const fsT = Theme.fs.tiny;
        const fsB = Theme.fs.body;
        const valY = y + 17;
        const labW = Math.ceil(textWidth(label, fsT));
        const valW = Math.ceil(textWidth(valStr, fsB) * 1.05);
        const subW = sub ? Math.ceil(textWidth(sub, fsT)) + 2 : 0;
        let labMax = tw;
        let subX = -1;
        let subY = y;
        let subH = labH;
        if (sub) {
            if (labW + 4 + subW <= tw) {
                subX = tx + labW + 4;
            } else if (valW + 5 + subW <= tw) {
                subX = tx + valW + 5;
                subY = valY;
                subH = 20;
            } else {
                labMax = tw - subW - 4;
                subX = tx + labMax + 4;
            }
        }
        text(node, tx, y, label, { size: fsT, color: Theme.textDim, width: labMax, wrap: false, shrink: true, height: labH });
        text(node, tx, valY, valStr, { size: fsB, color: Theme.paper, bold: true, width: tw, wrap: false, shrink: true, height: 20 });
        if (sub) text(node, subX, subY, sub, { size: fsT, color: subColor, width: subW + 2, wrap: false, shrink: true, height: subH });
    }

    private updatePortrait(node: Node, g: Paint): void {
        const gm = this.ui.gm!;
        const w = this.w;
        const s = gm.state;
        const keys = topKeys(s);
        const d = gm.ctx.date;
        const t0 = LAYOUT.padT;
        const x0 = LAYOUT.padL + 12;
        const right = w - LAYOUT.padR - 10;
        // 第一行
        const dt = text(node, x0, t0 + 6, `${d.year}年${d.month}月`, { size: Theme.fs.h2, color: Theme.paper, bold: true });
        text(node, x0 + dt.w + 10, t0 + 12, `第 ${s.turn} / ${gm.maxTurns} 回合`, { size: Theme.fs.small, color: Theme.textDim, width: Math.max(40, right - x0 - dt.w - 80), wrap: false, shrink: true, height: 18 });
        const menuW = 56;
        button(node, right - menuW, t0 + 5, menuW, 30, '菜单', () => this.ui.openMenu(), { kind: 'quiet', size: Theme.fs.small });
        drawRect(g, x0 - 2, t0 + 40, right - x0 + 2, 1, Theme.deskLine, null);
        // 第二行：五格
        const rowY = t0 + 42;
        const rowH = this.h - rowY - 5;
        const cw = (right - x0 + 4) / keys.length;
        this.ui.guide.anchor('stats', makeNode('stats', node, x0 - 4, rowY, right - x0 + 4, rowH));
        keys.forEach((k, i) => {
            const x = x0 - 4 + i * cw;
            if (i > 0) drawRect(g, x, rowY + 6, 1, rowH - 12, Theme.deskLine, null);
            const def = INDICATOR_MAP[k];
            const v = s.country[k];
            const tx = x + 6;
            const tw = cw - 10;
            let valStr = valueText(k, v).replace(currencyName(), '').replace('年化', '');
            if (k === 'politicalCapital') valStr = `${v.toFixed(0)} 点`;
            let sub = '';
            let subColor = Theme.textDim;
            if (k === 'politicalCapital') {
                sub = `+${gm.ctx.politics.pcIncomePreview()}`;
                subColor = Theme.goodOnDark;
            } else {
                const dd = lastDelta(gm, k);
                if (Math.abs(dd) > (def.kind === 'currency' ? moneyStep() : 0.05)) {
                    sub = arrow(dd);
                    subColor = colorFor(deltaGood(k, dd), true);
                }
            }
            TopBar.cell(node, tx, rowY + 3, tw, 17, def.short || def.name, valStr, sub, subColor);
            const hs = hotspot(node, x + 1, rowY, cw - 2, rowH, () => {});
            this.ui.tooltip.bindIndicator(hs, 'state.' + k);
            this.ui.guide.anchor('stat.' + k, hs);
        });
    }
}
