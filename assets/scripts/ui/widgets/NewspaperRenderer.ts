/**
 * NewspaperRenderer：把 NewsSystem 生成的报纸数据排成报纸版面（报头、头条、分栏文章、市场行情）。
 */
import { Node } from 'cc';
import type { GameManager } from '../../core/GameManager';
import type { Newspaper } from '../../core/types';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { makeNode, drawRect, text, paintOf } from '../UIKit';

function priceOfIssue(gm: GameManager, turn: number): string {
    const snap = gm.state.history.find(h => h.turn === turn);
    const pl = snap ? snap.values.priceLevel : 100;
    const np = gm.scenario.meta.newspaperPrice;
    if (np) {
        const v = np.base * pl / 100;
        return `${v >= 100 ? Math.round(v) : v.toFixed(v < 10 ? 1 : 0)} ${np.unit}`;
    }
    const marks = 0.2 * pl / 100;
    if (marks < 1) return `${Math.round(marks * 100)} 芬尼`;
    if (marks < 1e4) return `${marks.toFixed(marks < 10 ? 1 : 0)} 马克`;
    if (marks < 1e8) return `${(marks / 1e4).toFixed(1)} 万马克`;
    if (marks < 1e12) return `${(marks / 1e8).toFixed(1)} 亿马克`;
    return `${(marks / 1e12).toFixed(1)} 万亿马克`;
}

/** 在 parent 的 (x,y) 处绘制报纸，返回总高度 */
export function renderNewspaper(gm: GameManager, parent: Node, x: number, y: number, w: number, paper: Newspaper): number {
    const n = makeNode('newspaper', parent, x, y, w, 10);
    const g = paintOf(n);
    const compact = LAYOUT.compact;
    const narrow = w < 520;
    const pad = narrow ? 14 : compact ? 16 : 22;
    const iw = w - pad * 2;
    const rules: { y: number; h: number }[] = [];
    let yy = pad;

    // 报头
    rules.push({ y: yy, h: 3 });
    yy += 8;
    const mastSize = compact ? Theme.fs.mast : Theme.fs.mast + 8;
    const mast = text(n, pad, yy, paper.masthead, { size: mastSize, color: Theme.textInk, bold: true, width: iw, align: 'center', lineHeight: mastSize + 10 });
    yy += mast.h + 2;
    rules.push({ y: yy, h: 1 });
    yy += 5;
    const meta = `第 ${paper.issue} 期　·　${paper.year}年${paper.month}月　·　首都　·　每份 ${priceOfIssue(gm, paper.turn)}`;
    text(n, pad, yy, meta, { size: Theme.fs.small, color: Theme.textInkDim, width: iw, align: 'center', wrap: false, shrink: true, height: 20 });
    yy += 22;
    rules.push({ y: yy, h: 3 });
    yy += 14;

    // 头条
    const hl = paper.headline;
    const hlSize = narrow ? Theme.fs.h1 : Theme.fs.h1 + 4;
    const ht = text(n, pad, yy, hl.headline, { size: hlSize, color: Theme.textInk, bold: true, width: iw, align: 'center', lineHeight: hlSize + 8 });
    yy += ht.h + 10;
    const indent = narrow ? 0 : 30;
    const hb = text(n, pad + indent, yy, hl.body, { size: Theme.fs.body, color: Theme.textInk, width: iw - indent * 2, lineHeight: 26 });
    yy += hb.h + 14;
    rules.push({ y: yy, h: 1 });
    yy += 12;

    // 分栏文章
    const cols = w >= 700 ? 3 : narrow ? 1 : 2;
    const gap = 20;
    const cw = (iw - gap * (cols - 1)) / cols;
    const colTop = yy;
    const colY: number[] = [];
    for (let i = 0; i < cols; i++) colY.push(yy);
    const sepXs: number[] = [];
    for (let i = 1; i < cols; i++) sepXs.push(pad + i * (cw + gap) - gap / 2);
    for (const a of paper.articles) {
        const ci = colY.indexOf(Math.min(...colY));
        const cx = pad + ci * (cw + gap);
        let cy = colY[ci];
        if (a.section) {
            const sec = text(n, cx, cy, a.section, { size: Theme.fs.tiny, color: Theme.red, bold: true, width: cw, wrap: false });
            cy += sec.h + 2;
        }
        const h1 = text(n, cx, cy, a.headline, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: cw, lineHeight: 24 });
        cy += h1.h + 6;
        // 单栏时正文用正常字号（行更长，读起来更舒服）
        const b = text(n, cx, cy, a.body, { size: narrow ? Theme.fs.body : Theme.fs.small, color: Theme.textInk, width: cw, lineHeight: narrow ? 24 : 21 });
        cy += b.h + 12;
        drawRect(g, cx + cw * 0.3, cy - 6, cw * 0.4, 1, Theme.paperLine, null);
        colY[ci] = cy + 6;
    }
    const artBottom = Math.max(...colY);
    yy = artBottom + 4;

    // 市场行情
    if (paper.market && paper.market.length > 0) {
        rules.push({ y: yy, h: 1 });
        yy += 10;
        text(n, pad, yy, '市场行情', { size: Theme.fs.small, color: Theme.red, bold: true });
        yy += 22;
        const mcols = narrow ? 1 : 2;
        const mw = iw / mcols;
        paper.market.forEach((m, i) => {
            text(n, pad + (i % mcols) * mw, yy + Math.floor(i / mcols) * 20, '▪ ' + m, { size: Theme.fs.tiny, color: Theme.textInk, width: mw - 10, wrap: false, shrink: true });
        });
        yy += Math.ceil(paper.market.length / mcols) * 20 + 6;
    }
    rules.push({ y: yy, h: 3 });
    yy += pad;

    // 纸张与线条（最后绘制，画布位于最底层）
    drawRect(g, 4, 4, w, yy, Theme.shadeLight, null);
    drawRect(g, 0, 0, w, yy, Theme.paper, Theme.paperLine, 1);
    for (const r of rules) drawRect(g, pad, r.y, iw, r.h, Theme.textInk, null);
    // 栏间竖线
    for (const sx of sepXs) drawRect(g, sx, colTop, 1, artBottom - colTop - 8, Theme.paperLine, null);
    return yy;
}
