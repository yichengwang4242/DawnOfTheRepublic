/**
 * StatusView：国势概览（手机布局）——桌面版右侧栏的内容：危机预警、重要指标、派系支持。
 * 宽屏时分两栏：左栏危机与指标，右栏派系；窄屏时上下排列。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { scroll, makeNode, drawRect, paintOf, button } from '../UIKit';
import { pageHeader, PAD } from './ViewKit';
import { StatusBlocks } from '../frame/SidePanel';

export class StatusView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const crit = s.warnings.filter(x => x.level === 'critical').length;
        const right = s.warnings.length === 0 ? '暂无危机' : crit > 0 ? `紧急危机 ${crit} 项` : `预警 ${s.warnings.length} 项`;
        const hh = pageHeader(parent, w, '国势概览', '点按任一行查看变化原因', right);
        const sv = scroll(parent, 0, hh, w, h - hh, 'state');
        const c = sv.content;
        const twoCols = w >= 600;
        const gap = 12;
        const colW = twoCols ? Math.floor((w - PAD * 2 - gap) / 2) : w - PAD * 2;
        const lx = PAD;
        const rx = twoCols ? PAD + colW + gap : PAD;

        // 深色底板（先放占位节点，内容画完后再定高度）
        const bgL = paintOf(makeNode('bgL', c, 0, 0, 1, 1));
        const bgR = twoCols ? paintOf(makeNode('bgR', c, 0, 0, 1, 1)) : null;

        const top = 10;
        let yl = StatusBlocks.warnings(ui, c, lx, top + 8, colW);
        yl = StatusBlocks.indicators(ui, c, lx, yl, colW);
        // 手机上“经济”不单独占标签，从这里进入
        ui.guide.anchor('state.economy', button(c, lx + 12, yl + 2, colW - 24, 38, '财政收支与经济图表  ›', () => ui.openView('economy'), { kind: 'normal', size: Theme.fs.body }).node);
        yl += 52;
        let yr: number;
        if (twoCols) {
            yr = StatusBlocks.factions(ui, c, rx, top + 8, colW, false);
            drawRect(bgL, lx, top, colW, yl - top, Theme.ink, Theme.deskLine, 1);
            drawRect(bgR!, rx, top, colW, yr - top, Theme.ink, Theme.deskLine, 1);
        } else {
            yr = StatusBlocks.factions(ui, c, lx, yl, colW, false);
            drawRect(bgL, lx, top, colW, yr - top, Theme.ink, Theme.deskLine, 1);
        }
        sv.setContentHeight(Math.max(yl, yr) + 16);
    }
}
