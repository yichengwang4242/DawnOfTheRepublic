/**
 * Chart：用 Sprite 线段绘制的折线图（档案统计图风格：细墨线、无填充渐变）。
 * 数值跨度很大时（恶性通胀）自动改用对数刻度。
 */
import { Node, Color } from 'cc';
import { Theme } from '../Theme';
import { makeNode, drawRect, text, paintOf } from '../UIKit';
import { LAYOUT } from '../ViewIds';

export interface ChartOpts {
    title: string;
    color?: Color;
    format: (v: number) => string;
    xLabels?: string[];
    /** 强制对数刻度 */
    log?: boolean;
    /** 参考线（例如 50） */
    ref?: number;
    onPaper?: boolean;
    /** 第二条序列（对比用，虚线） */
    compare?: { values: number[]; color: Color; name: string };
}

function tf(v: number, log: boolean): number {
    if (!log) return v;
    return Math.sign(v) * Math.log10(1 + Math.abs(v));
}

export function lineChart(parent: Node, x: number, y: number, w: number, h: number, values: number[], o: ChartOpts): Node {
    const n = makeNode('chart', parent, x, y, w, h);
    const g = paintOf(n);
    const onPaper = o.onPaper !== false;
    const ink = onPaper ? Theme.textInk : Theme.textOnDark;
    const dim = onPaper ? Theme.textInkDim : Theme.textDim;
    const grid = onPaper ? Theme.paperDark : Theme.deskLine;
    const color = o.color || Theme.red;
    drawRect(g, 0, 0, w, h, null, onPaper ? Theme.paperLine : Theme.deskLine, 1);

    text(n, 8, 6, o.title, { size: Theme.fs.small, color: ink, bold: true, width: w * 0.6, wrap: false });
    const finite = values.filter(v => isFinite(v));
    const last = finite.length > 0 ? finite[finite.length - 1] : NaN;
    text(n, w * 0.4, 6, isFinite(last) ? o.format(last) : '—', { size: Theme.fs.small, color, bold: true, width: w * 0.6 - 8, align: 'right', wrap: false, shrink: true });

    const all = finite.concat(o.compare ? o.compare.values.filter(v => isFinite(v)) : []);
    if (all.length < 2) {
        text(n, 0, h / 2 - 8, '数据不足（至少需要两个月）', { size: Theme.fs.tiny, color: dim, width: w, align: 'center', wrap: false });
        return n;
    }
    let mn = Math.min(...all);
    let mx = Math.max(...all);
    const absMax = Math.max(Math.abs(mn), Math.abs(mx));
    const sorted = all.map(Math.abs).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const log = o.log !== undefined ? o.log : absMax > 50 * Math.max(1, median);
    if (o.ref !== undefined) { mn = Math.min(mn, o.ref); mx = Math.max(mx, o.ref); }
    let tmn = tf(mn, log), tmx = tf(mx, log);
    if (tmx - tmn < 1e-9) { tmx += 1; tmn -= 1; }
    const padV = (tmx - tmn) * 0.08;
    tmn -= padV; tmx += padV;

    // 刻度字号：手机上略大；最上方的刻度留出与标题的距离
    const axis = LAYOUT.compact ? 11 : 10;
    const px0 = LAYOUT.compact ? 58 : 52, px1 = w - 10, py0 = 38, py1 = h - 22;
    const X = (i: number, len: number) => px0 + (len <= 1 ? 0 : (i / (len - 1)) * (px1 - px0));
    const Y = (v: number) => py1 - ((tf(v, log) - tmn) / (tmx - tmn)) * (py1 - py0);

    // 网格与刻度
    for (let k = 0; k <= 3; k++) {
        const tv = tmn + (tmx - tmn) * (k / 3);
        const gy = py1 - (py1 - py0) * (k / 3);
        drawRect(g, px0, gy, px1 - px0, 1, grid, null);
        const real = log ? Math.sign(tv) * (Math.pow(10, Math.abs(tv)) - 1) : tv;
        text(n, 2, gy - 8, o.format(real), { size: axis, color: dim, width: px0 - 6, align: 'right', wrap: false, shrink: true, height: 16 });
    }
    if (o.ref !== undefined) {
        const ry = Y(o.ref);
        for (let xx = px0; xx < px1; xx += 8) drawRect(g, xx, ry, 4, 1, dim, null);
    }
    if (log) text(n, px0 + 4, py0 - 2, '对数刻度', { size: axis, color: dim });

    // 横轴标签
    if (o.xLabels && o.xLabels.length > 0) {
        const L = o.xLabels.length;
        const idx = L > 2 ? [0, Math.floor((L - 1) / 2), L - 1] : [0, L - 1];
        for (const i of idx) {
            const lx = X(i, L);
            const al = i === 0 ? 'left' : i === L - 1 ? 'right' : 'center';
            const bw = 70;
            const bx = al === 'left' ? lx - 4 : al === 'right' ? lx - bw + 4 : lx - bw / 2;
            text(n, bx, py1 + 3, o.xLabels[i], { size: axis, color: dim, width: bw, align: al as any, wrap: false, height: 16 });
        }
    }

    const plot = (vals: number[], col: Color, dashed: boolean, lw: number) => {
        let px = 0, py = 0, started = false;
        for (let i = 0; i < vals.length; i++) {
            const v = vals[i];
            if (!isFinite(v)) { started = false; continue; }
            const xx = X(i, vals.length), yy = Y(v);
            if (started && !(dashed && i % 2 === 1)) g.line(px, py, xx, yy, col, lw);
            px = xx; py = yy; started = true;
        }
    };
    if (o.compare) plot(o.compare.values, o.compare.color, true, 1.5);
    plot(values, color, false, 2);
    // 末端标记
    if (isFinite(last)) {
        const li = values.length - 1;
        drawRect(g, X(li, values.length) - 3, Y(last) - 3, 6, 6, color, null);
    }
    return n;
}
