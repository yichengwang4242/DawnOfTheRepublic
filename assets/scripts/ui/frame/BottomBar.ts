/**
 * BottomBar：底栏——本月待办事项与“结束本月”按钮。
 */
import { Node, Color } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { clearChildren, drawRect, text, hotspot, makeNode, button, paintOf } from '../UIKit';

interface Todo { mark: string; text: string; color: Color; onClick?: () => void }

export class BottomBar {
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

    /** 手机布局没有底栏（“结束本月”在左侧竖条底部） */
    detach(): void {
        this.node = null;
    }

    update(): void {
        const node = this.node;
        const gm = this.ui.gm;
        if (!node || !node.isValid || !gm) return;
        clearChildren(node);
        const w = this.w, h = this.h;
        const g = paintOf(makeNode('bg', node, 0, 0, w, h));
        drawRect(g, 0, 0, w, h, Theme.ink, null);
        drawRect(g, 0, 0, w, 2, Theme.copper, null);
        drawRect(g, 0, 4, w, 1, Theme.deskLine, null);

        const s = gm.state;
        const ended = s.phase !== 'playing';
        text(node, 16, 10, '本月待办', { size: Theme.fs.small, color: Theme.copperLight, bold: true, width: 86, wrap: false, shrink: true, height: 20 });
        text(node, 16, 32, ended ? '执政已结束' : `${gm.ctx.date.year}年${gm.ctx.date.month}月`, { size: Theme.fs.tiny, color: Theme.textDim, width: 86, wrap: false, shrink: true, height: 16 });

        const todos: Todo[] = [];
        const pending = s.pendingEvents.length;
        if (!ended) {
            todos.push(pending > 0
                ? { mark: '□', text: `批示公文：尚余 ${pending} 份`, color: Theme.badOnDark, onClick: () => this.ui.openEvent() }
                : { mark: '■', text: '公文已全部批示', color: Theme.goodOnDark });
            const d = gm.ctx.country.derived();
            const used = gm.ctx.policies.reformsThisTurn();
            todos.push({
                mark: used >= d.maxReforms ? '■' : '□',
                text: `政策改革：本月已推行 ${used} / ${d.maxReforms} 项`,
                color: Theme.textOnDark,
                onClick: () => this.ui.openView('policy'),
            });
            todos.push({
                mark: '·',
                text: `政治资本 ${s.country.politicalCapital.toFixed(0)} 点（下月 +${gm.ctx.politics.pcIncomePreview()}）`,
                color: Theme.textOnDark,
                onClick: () => this.ui.openView('policy'),
            });
            const crit = s.warnings.filter(x => x.level === 'critical');
            if (crit.length > 0) {
                const c = crit[0];
                const left = Math.max(0, c.turnsToTrigger - c.counter);
                todos.push({ mark: '!', text: `危机：${c.name}${c.counter > 0 ? `（${left} 个月内）` : ''}`, color: Theme.badOnDark });
            }
        } else {
            todos.push({ mark: '■', text: '查看结局与历史档案', color: Theme.copperLight, onClick: () => this.ui.openEnding() });
        }

        const btnW = 196;
        const avail = w - 120 - btnW - 30;
        const cw = avail / Math.max(3, todos.length);
        todos.forEach((t, i) => {
            const x = 112 + i * cw;
            drawRect(g, x - 8, 12, 1, h - 24, Theme.deskLine, null);
            text(node, x, 10, t.mark + ' ' + t.text, { size: Theme.fs.small, color: t.color, width: cw - 14, height: h - 20, wrap: true });
            if (t.onClick) hotspot(node, x - 6, 6, cw - 6, h - 12, t.onClick);
        });

        if (!ended) {
            const label = pending > 0 ? `结束本月（待批 ${pending}）` : '结束本月  ▸';
            this.ui.guide.anchor('action', button(node, w - btnW - 16, 9, btnW, h - 18, label, () => this.ui.endTurn(), { kind: pending > 0 ? 'normal' : 'danger', size: Theme.fs.h3 }).node);
        } else {
            button(node, w - btnW - 16, 9, btnW, h - 18, '回到主菜单', () => this.ui.showTitle(), { kind: 'normal', size: Theme.fs.h3 });
        }
    }
}
