/**
 * SidePanel：右侧栏——危机预警、重要指标、派系支持（桌面布局常驻）。
 * 各小节由 StatusBlocks 绘制，手机布局的“国势”页复用同一套小节。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { clearChildren, drawRect, text, hotspot, makeNode, scroll, meter, setRect, paintOf } from '../UIKit';
import { lastDelta, lastFactionDelta, deltaGood, colorFor, arrow, valueText, supportLabel } from '../Present';
import { INDICATOR_MAP } from '../../core/Indicators';
import { isEnglish } from '../../core/Locale';
import { moneyStep } from '../../core/ScenarioTerms';

const KEYS = ['stability', 'adminCapacity', 'internationalRelations', 'parliamentSupport', 'industrialOutput', 'foodSupply', 'currencyCredibility', 'debt', 'strikeIntensity'];

/** 深色底上的状态小节；每个函数在 (x, y) 处绘制宽 w 的一节，返回下一节的 y */
export const StatusBlocks = {
    title(parent: Node, x: number, y: number, w: number, title: string, note?: string): number {
        text(parent, x + 14, y, title, { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        if (note) text(parent, x + 14, y + 2, note, { size: Theme.fs.tiny, color: Theme.textDim, width: w - 28, align: 'right', wrap: false });
        const g = paintOf(makeNode('l', parent, x + 14, y + 25, w - 28, 1));
        drawRect(g, 0, 0, w - 28, 1, Theme.copper, null);
        return y + 32;
    },

    warnings(ui: UIManager, c: Node, x: number, y: number, w: number): number {
        const s = ui.gm!.state;
        y = StatusBlocks.title(c, x, y, w, '危机预警', s.warnings.length > 0 ? `${s.warnings.length} 项` : '');
        if (s.warnings.length === 0) {
            const t = text(c, x + 14, y, '暂无迫在眉睫的危机。', { size: Theme.fs.small, color: Theme.textDim, width: w - 28 });
            y += t.h + 10;
        }
        for (const wn of s.warnings) {
            const critical = wn.level === 'critical';
            const col = critical ? Theme.badOnDark : Theme.warn;
            const bw = w - 20;
            const box = makeNode('warn', c, x + 10, y, bw, 10);
            const g = paintOf(box);
            let yy = 6;
            const title = text(box, 10, yy, (critical ? '【紧急】' : '【警告】') + wn.name, { size: Theme.fs.small, color: col, bold: true, width: bw - 20 });
            yy += title.h + 2;
            if (wn.counter > 0) {
                const left = Math.max(0, wn.turnsToTrigger - wn.counter);
                const tt = text(box, 10, yy, left > 0 ? `若不扭转，约 ${left} 个月后爆发` : '即将爆发！', { size: Theme.fs.tiny, color: col, width: bw - 20 });
                yy += tt.h + 2;
            }
            const body = text(box, 10, yy, wn.text, { size: Theme.fs.tiny, color: Theme.textOnDark, width: bw - 20 });
            yy += body.h + 2;
            const adv = text(box, 10, yy, '对策：' + wn.advice, { size: Theme.fs.tiny, color: Theme.textDim, width: bw - 20 });
            yy += adv.h + 6;
            drawRect(g, 0, 0, bw, yy, critical ? Theme.red : Theme.desk, col, 1);
            setRect(box, x + 10, y, bw, yy);
            y += yy + 6;
        }
        return y + 6;
    },

    indicators(ui: UIManager, c: Node, x: number, y: number, w: number): number {
        const gm = ui.gm!;
        const s = gm.state;
        y = StatusBlocks.title(c, x, y, w, '重要指标', '较上月');
        const inner = w - 28;
        const nameW = Math.round(inner * 0.45);
        const valW = Math.round(inner * 0.36);
        const arrW = inner - nameW - valW;
        const rowH = Theme.fs.small + 10;
        // 剧本可自定指标列表（法国）；有外国援助的剧本（韩国）用“援助”替换“债务”一行
        const custom = gm.scenario.meta.sidePanel;
        const allKeys = custom && custom.length ? custom.filter(k => INDICATOR_MAP[k])
            : INDICATOR_MAP['foreignAid'].visible ? KEYS.map(k => k === 'debt' ? 'foreignAid' : k) : KEYS;
        const focus = s.scenarioId === 'france1848' ? (s.flags.prince_return && s.turn <= 10 ? 'challenger' : 'parliamentSupport')
            : s.scenarioId === 'colombia1948' ? 'violence'
            : s.scenarioId === 'mexico1911' ? 'conspiracy' : '';
        const keys = allKeys.filter(k => k !== 'stability' && k !== focus);
        for (const k of keys) {
            const def = INDICATOR_MAP[k];
            const v = s.country[k];
            const d = lastDelta(gm, k);
            const good = deltaGood(k, d);
            text(c, x + 14, y, def.name, { size: Theme.fs.small, color: Theme.textOnDark, width: nameW, wrap: false, shrink: true });
            text(c, x + 14 + nameW, y, valueText(k, v), { size: Theme.fs.small, color: Theme.paper, bold: true, width: valW, wrap: false, align: 'right', shrink: true });
            const eps = def.kind === 'currency' ? moneyStep() : 0.05;
            text(c, x + 14 + nameW + valW, y, Math.abs(d) > eps ? arrow(d) : '—', { size: Theme.fs.small, color: colorFor(good, true), width: arrW, wrap: false, align: 'right' });
            const hs = hotspot(c, x + 8, y - 2, w - 16, rowH, () => {});
            ui.tooltip.bindIndicator(hs, 'state.' + k);
            y += rowH;
        }
        return y + 10;
    },

    /** openOnTap：点按整行跳到派系页（桌面右侧栏）；否则点按显示支持度成因 */
    factions(ui: UIManager, c: Node, x: number, y: number, w: number, openOnTap: boolean): number {
        const gm = ui.gm!;
        const s = gm.state;
        y = StatusBlocks.title(c, x, y, w, '派系支持', '支持度 / 激进');
        const inner = w - 28;
        const x0 = x + 14;
        // English group names are longer ("Middle class", "Civil servants"): give them more room.
        const nameW = Math.round(inner * (isEnglish() ? 0.34 : 0.28));
        const supW = Math.round(inner * (isEnglish() ? 0.36 : 0.42));
        const dW = Math.round(inner * 0.15);
        const rowH = Theme.fs.small + 18;
        for (const f of gm.scenario.factions) {
            const st = s.factions[f.id];
            const d = lastFactionDelta(gm, f.id);
            const col = st.support >= 55 ? Theme.goodOnDark : st.support >= 40 ? Theme.textOnDark : Theme.badOnDark;
            text(c, x0, y, f.shortName, { size: Theme.fs.small, color: Theme.textOnDark, width: nameW - 4, wrap: false, shrink: true });
            text(c, x0 + nameW, y, `${st.support.toFixed(0)} ${supportLabel(st.support)}`, { size: Theme.fs.small, color: col, width: supW, wrap: false, shrink: true });
            text(c, x0 + nameW + supW, y, Math.abs(d) >= 0.5 ? arrow(d) + Math.abs(d).toFixed(0) : '—', { size: Theme.fs.tiny, color: colorFor(Math.abs(d) >= 0.5 ? d > 0 : null, true), width: dW, wrap: false, align: 'right' });
            text(c, x0 + nameW + supW + dW, y, st.radicalism.toFixed(0), { size: Theme.fs.tiny, color: st.radicalism >= 55 ? Theme.badOnDark : Theme.textDim, width: inner - nameW - supW - dW, wrap: false, align: 'right' });
            meter(c, x0, y + rowH - 11, inner, 3, st.support / 100, col, Theme.deskLine, 0.5);
            const hs = hotspot(c, x + 8, y - 2, w - 16, rowH, openOnTap ? () => { ui.selection.factionId = f.id; ui.openView('faction'); } : () => {});
            ui.tooltip.bindIndicator(hs, `faction.${f.id}.support`);
            y += rowH;
        }
        y += 8;
        const pop = gm.ctx.country.derived();
        const t2 = text(c, x0, y, `民意支持（按人口）${pop.popularSupport.toFixed(0)}　·　权力集团支持 ${pop.powerSupport.toFixed(0)}`, { size: Theme.fs.tiny, color: Theme.textDim, width: inner });
        y += t2.h + 4;
        const t3 = text(c, x0, y, `政变风险 ${pop.coupRisk > 60 ? '高' : pop.coupRisk > 30 ? '中' : '低'}　·　行政效率 ${(pop.efficiency * 100).toFixed(0)}%`, { size: Theme.fs.tiny, color: pop.coupRisk > 60 ? Theme.badOnDark : Theme.textDim, width: inner });
        return y + t3.h + 16;
    },
};

export class SidePanel {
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

    /** 手机布局不使用右侧栏 */
    detach(): void {
        this.node = null;
    }

    update(): void {
        const node = this.node;
        const gm = this.ui.gm;
        if (!node || !node.isValid || !gm) return;
        clearChildren(node);
        const w = this.w, h = this.h;
        const bg = paintOf(makeNode('bg', node, 0, 0, w, h));
        drawRect(bg, 0, 0, w, h, Theme.ink, null);
        drawRect(bg, 0, 0, 1, h, Theme.deskLine, null);
        const sv = scroll(node, 0, 0, w, h, 'side');
        const c = sv.content;
        let y = 10;
        /* 危机预警放在最上方，保证一眼可见 */
        y = StatusBlocks.warnings(this.ui, c, 0, y, w);
        y = StatusBlocks.indicators(this.ui, c, 0, y, w);
        y = StatusBlocks.factions(this.ui, c, 0, y, w, true);
        sv.setContentHeight(y);
    }
}
