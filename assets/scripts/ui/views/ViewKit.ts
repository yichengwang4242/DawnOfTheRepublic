/**
 * ViewKit：中央内容区常用的版式部件（页眉、纸张、小节标题、表格行）。
 */
import { Node, Color, UITransform } from 'cc';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { makeNode, drawRect, text, TextOpts, paintOf, button, textWidth } from '../UIKit';

export const PAD = 16;

/** 视图页眉：返回页眉高度。手机布局更矮，右侧说明只在放得下时显示 */
export function pageHeader(parent: Node, w: number, title: string, subtitle = '', right = '', back?: () => void): number {
    const compact = LAYOUT.compact;
    const h = compact ? 38 : 52;
    const g = paintOf(makeNode('hdr', parent, 0, 0, w, h));
    drawRect(g, 0, 0, w, h, Theme.desk, null);
    drawRect(g, PAD, h - 6, w - PAD * 2, 1, Theme.copper, null);
    drawRect(g, PAD, h - 3, w - PAD * 2, 1, Theme.deskLine, null);
    const ty = compact ? 6 : 10;
    // 二级页面：标题左侧为返回按钮
    const bw = back ? 40 : 0;
    if (back) button(parent, PAD - 6, ty - 3, bw - 4, h - 12, '‹', back, { kind: 'quiet', size: Theme.fs.h2 });
    const t = text(parent, PAD + bw, ty, title, { size: Theme.fs.h2, color: Theme.paper, bold: true });
    const subY = ty + Math.round((Theme.fs.h2 - Theme.fs.small) * 0.6) + 1;
    // 窄屏：说明文字放不下时整段省略，而不是缩成看不清的小字（缩小不超过 15%）
    const fits = (str: string, avail: number) => !LAYOUT.portrait || textWidth(str, Theme.fs.small) <= avail * 1.15;
    const rightAvail = Math.min(260, Math.round(w * (LAYOUT.portrait ? 0.4 : 0.3)));
    const showRight = !!right && fits(right, rightAvail);
    const rightW = showRight ? Math.min(rightAvail, Math.ceil(textWidth(right, Theme.fs.small)) + 4) : 0;
    const subAvail = w - PAD * 2 - bw - t.w - 12 - rightW - 8;
    if (subtitle && subAvail > 40 && fits(subtitle, subAvail)) text(parent, PAD + bw + t.w + 12, subY, subtitle, { size: Theme.fs.small, color: Theme.textDim, width: subAvail, wrap: false, shrink: compact });
    if (showRight) text(parent, w - PAD - rightW, subY, right, { size: Theme.fs.small, color: Theme.copperLight, width: rightW, align: 'right', wrap: false, shrink: compact });
    return h;
}

export { textWidth } from '../UIKit';

/** 纸张（档案页）。内容画完后调用 finish(h) 确定高度 */
export interface Sheet { node: Node; finish(h: number): void }

export function sheet(parent: Node, x: number, y: number, w: number, style: 'paper' | 'folder' | 'dark' = 'paper'): Sheet {
    const n = makeNode('sheet', parent, x, y, w, 10);
    const g = paintOf(n);
    return {
        node: n,
        finish(h: number) {
            n.getComponent(UITransform)!.setContentSize(w, h);
            g.clear();
            if (style === 'paper') {
                drawRect(g, 3, 3, w, h, Theme.shadeLight, null);
                drawRect(g, 0, 0, w, h, Theme.paper, Theme.paperLine, 1);
            } else if (style === 'folder') {
                drawRect(g, 0, 0, w, h, Theme.green, Theme.ink, 1);
                drawRect(g, 0, 0, w, 3, Theme.copper, null);
            } else {
                drawRect(g, 0, 0, w, h, Theme.ink, Theme.deskLine, 1);
            }
        },
    };
}

/** 纸面上的小节标题：返回下一行 y */
export function sectionTitle(parent: Node, x: number, y: number, w: number, title: string, onPaper = true, note = ''): number {
    const col = onPaper ? Theme.red : Theme.copperLight;
    text(parent, x, y, title, { size: Theme.fs.h3, color: col, bold: true });
    if (note) text(parent, x, y + 3, note, { size: Theme.fs.tiny, color: onPaper ? Theme.textInkDim : Theme.textDim, width: w, align: 'right', wrap: false });
    const g = paintOf(makeNode('l', parent, x, y + 27, w, 2));
    drawRect(g, 0, 0, w, 1, onPaper ? Theme.textInk : Theme.copper, null);
    return y + 34;
}

/** 段落：返回下一行 y */
export function para(parent: Node, x: number, y: number, w: number, str: string, o: TextOpts = {}): number {
    const t = text(parent, x, y, str, Object.assign({ size: Theme.fs.body, color: Theme.textInk, width: w }, o));
    return y + t.h;
}

/** 三列数据行：名称 | 数值 | 备注，返回行高 */
export function dataRow(parent: Node, x: number, y: number, w: number, cols: { text: string; w: number; color?: Color; align?: 'left' | 'right' | 'center'; bold?: boolean; size?: number }[], line = true): number {
    let cx = x;
    let h = 22;
    for (const c of cols) {
        const t = text(parent, cx, y, c.text, { size: c.size || Theme.fs.small, color: c.color || Theme.textInk, width: c.w - 6, align: c.align || 'left', bold: c.bold, wrap: false, shrink: true, height: 22 });
        h = Math.max(h, t.h);
        cx += c.w;
    }
    if (line) {
        const g = paintOf(makeNode('rl', parent, x, y + h + 1, w, 1));
        drawRect(g, 0, 0, w, 1, Theme.paperDark, null);
    }
    return h + 4;
}
