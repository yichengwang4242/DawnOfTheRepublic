/**
 * Tooltip：指标工具提示。桌面端悬停显示，触屏端点按显示（点按任意处关闭）。
 * 内容来自 GameManager.explainIndicator：上月变动来源（账簿）、本月已发生的变化、结构性目标的构成。
 */
import { Node, UITransform, Vec3, Color } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { makeNode, clearChildren, drawRect, text, blocker, clickable, Rect, paintOf } from '../UIKit';
import { INDICATOR_MAP } from '../../core/Indicators';
import { fmtIndicator, fmtSigned } from '../../core/Format';
import { changeText } from '../Present';
import { moneyStep } from '../../core/ScenarioTerms';

export interface TipRow { label: string; value: string; color?: Color }
export interface TipSection { title: string; rows: TipRow[] }
export interface TipContent { title: string; value?: string; desc?: string; sections: TipSection[]; note?: string }

const TIP_W = 348;

const UNIT_KINDS = ['index', 'bigIndex', 'score', 'signed'];

export class Tooltip {
    private layer: Node | null = null;
    private current: Node | null = null;
    private pinned = false;

    constructor(private ui: UIManager) {}

    attach(layer: Node): void {
        this.layer = layer;
        this.current = null;
        this.pinned = false;
    }

    /** 为节点绑定工具提示 */
    bind(node: Node, content: () => TipContent): void {
        clickable(node, () => this.show(content(), node, true), {
            onEnter: () => { if (!this.pinned) this.show(content(), node, false); },
            onLeave: () => { if (!this.pinned) this.hide(); },
        });
    }

    bindIndicator(node: Node, target: string): void {
        this.bind(node, () => this.indicatorContent(target));
    }

    indicatorContent(target: string): TipContent {
        const gm = this.ui.gm!;
        const ex = gm.explainIndicator(target);
        const p = target.split('.');
        const isState = p[0] === 'state';
        const fmtV = (v: number) => (isState ? fmtIndicator(p[1], v) : v.toFixed(0));
        const sections: TipSection[] = [];
        // 显示后为 0 的微小变动不列出（例如 -0.0 个百分点）
        const eps = isState && INDICATOR_MAP[p[1]] && INDICATOR_MAP[p[1]].kind === 'currency' ? moneyStep() : 0.05;
        const mkRows = (list: { label: string; delta: number }[]) => list.filter(x => Math.abs(x.delta) >= eps).slice(0, 7).map(x => ({
            label: x.label,
            value: changeText(target, x.delta),
            color: this.signColor(target, x.delta),
        }));
        const lastRows = mkRows(ex.lastTurn);
        const thisRows = mkRows(ex.thisTurn);
        if (lastRows.length > 0) sections.push({ title: '上月变动来源', rows: lastRows });
        if (thisRows.length > 0) sections.push({ title: '本月已发生', rows: thisRows });
        if (ex.driver) {
            // 月率类指标（通胀）的构成项是“每月百分点”，与标题中的年化值区分
            const compUnit = isState && INDICATOR_MAP[p[1]] && INDICATOR_MAP[p[1]].kind === 'monthlyRate' ? '%/月' : '';
            const comps = ex.driver.components.filter(c => Math.abs(c.value) >= 0.05)
                .sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 8);
            sections.push({
                title: `长期趋向：${fmtV(ex.driver.target)}（由以下因素构成）`,
                rows: comps.map(c => ({ label: c.label, value: fmtSigned(c.value, 1) + compUnit, color: this.signColor(target, c.value) })),
            });
        }
        let unit = '';
        if (isState && INDICATOR_MAP[p[1]]) unit = INDICATOR_MAP[p[1]].unit;
        return {
            title: ex.name,
            // 已自带单位的类型（金额、百分比、月率、点数）不再追加单位
            value: fmtV(ex.value) + (unit && isState && UNIT_KINDS.indexOf(INDICATOR_MAP[p[1]].kind) >= 0 ? '  ' + unit : ''),
            desc: ex.description,
            sections,
            note: sections.length === 0 ? '首次月末结算后，这里会列出影响该指标的主要因素。' : undefined,
        };
    }

    private signColor(target: string, d: number): Color {
        const p = target.split('.');
        let higherBetter: boolean | null = true;
        if (p[0] === 'state') {
            const def = INDICATOR_MAP[p[1]];
            higherBetter = def ? def.higherIsBetter : null;
            if (p[1] === 'inflation') higherBetter = false;
        } else if (p[2] === 'radicalism') {
            higherBetter = false;
        }
        if (higherBetter === null || Math.abs(d) < 1e-9) return Theme.textInkDim;
        return (d > 0) === higherBetter ? Theme.good : Theme.bad;
    }

    show(c: TipContent, anchor: Node, pinned: boolean): void {
        if (!this.layer || !anchor.isValid) return;
        this.hide();
        this.pinned = pinned;
        const layer = this.layer;
        if (pinned) blocker(layer, this.ui.W, this.ui.H, null, () => this.hide());
        // 窄屏时提示框不超过屏幕宽度
        const tipW = Math.min(TIP_W, this.ui.W - 16);
        const holder = makeNode('tip', layer, 0, 0, tipW, 10);
        const g = paintOf(holder);
        const pad = 12;
        const iw = tipW - pad * 2;
        let y = pad;
        const t = text(holder, pad, y, c.title, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: c.value ? iw * 0.55 : iw });
        if (c.value) text(holder, pad + iw * 0.55, y + 1, c.value, { size: Theme.fs.body, color: Theme.red, bold: true, width: iw * 0.45, align: 'right', wrap: false, shrink: true });
        y += t.h + 4;
        if (c.desc) {
            const d = text(holder, pad, y, c.desc, { size: Theme.fs.small, color: Theme.textInkDim, width: iw });
            y += d.h + 6;
        }
        const lines: number[] = [];
        // 手机屏幕矮：每节最多 4 行（已按影响大小排序），超出部分合并为一行说明
        const maxRows = LAYOUT.portrait ? 6 : LAYOUT.compact ? 4 : 99;
        for (const sec0 of c.sections) {
            const sec = sec0.rows.length > maxRows
                ? { title: sec0.title, rows: sec0.rows.slice(0, maxRows).concat([{ label: `……另有 ${sec0.rows.length - maxRows} 项较小因素`, value: '' }]) }
                : sec0;
            lines.push(y + 2);
            y += 8;
            const st = text(holder, pad, y, sec.title, { size: Theme.fs.small, color: Theme.copper, bold: true, width: iw });
            y += st.h + 2;
            if (sec.rows.length === 0) {
                const e = text(holder, pad, y, '（无）', { size: Theme.fs.small, color: Theme.textInkDim });
                y += e.h;
            }
            for (const r of sec.rows) {
                const lt = text(holder, pad, y, r.label, { size: Theme.fs.small, color: Theme.textInk, width: iw * 0.66 });
                text(holder, pad + iw * 0.66, y, r.value, { size: Theme.fs.small, color: r.color || Theme.textInk, width: iw * 0.34, align: 'right', wrap: false, shrink: true });
                y += Math.max(lt.h, 18);
            }
        }
        if (c.note) {
            y += 6;
            const n = text(holder, pad, y, c.note, { size: Theme.fs.small, color: Theme.textInkDim, italic: true, width: iw });
            y += n.h;
        }
        const h = y + pad;
        drawRect(g, 0, 0, tipW, h, Theme.paper, Theme.ink, 1);
        drawRect(g, 0, 0, tipW, 3, Theme.copper, null);
        for (const ly of lines) drawRect(g, pad, ly, iw, 1, Theme.paperLine, null);
        holder.getComponent(UITransform)!.setContentSize(tipW, h);
        // 定位：优先放在锚点下方，空间不足则放上方；左右夹在屏幕内
        const r = this.anchorRect(anchor);
        let x = r.x;
        let yy = r.y + r.h + 6;
        if (yy + h > this.ui.H - 6) yy = r.y - h - 6;
        if (yy < 6) {
            yy = Math.max(6, Math.min(this.ui.H - h - 6, r.y));
            x = r.x + r.w + 8;
            if (x + tipW > this.ui.W - 6) x = r.x - tipW - 8;
        }
        x = Math.max(6, Math.min(this.ui.W - tipW - 6, x));
        holder.setPosition(x, -yy, 0);
        this.current = holder;
    }

    anchorRect(anchor: Node): Rect {
        const bb = anchor.getComponent(UITransform)!.getBoundingBoxToWorld();
        const rootTr = this.ui.root.getComponent(UITransform)!;
        const p1 = rootTr.convertToNodeSpaceAR(new Vec3(bb.x, bb.y + bb.height, 0));
        const p2 = rootTr.convertToNodeSpaceAR(new Vec3(bb.x + bb.width, bb.y, 0));
        return { x: p1.x, y: -p1.y, w: p2.x - p1.x, h: p1.y - p2.y };
    }

    hide(): void {
        this.pinned = false;
        this.current = null;
        if (this.layer && this.layer.isValid) clearChildren(this.layer);
    }
}
