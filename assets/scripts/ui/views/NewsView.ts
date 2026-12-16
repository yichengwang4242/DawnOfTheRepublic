/**
 * NewsView：新闻报纸——阅读任意一期剧本里的报纸（全部期号存于历史档案）。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { LAYOUT, isSubView } from '../ViewIds';
import { text, scroll, button } from '../UIKit';
import { pageHeader, PAD } from './ViewKit';
import { renderNewspaper } from '../widgets/NewspaperRenderer';

export class NewsView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const papers = gm.state.newspapers;
        let idx = papers.length - 1;
        if (ui.selection.newsTurn !== null) {
            const i = papers.findIndex(p => p.turn === ui.selection.newsTurn);
            if (i >= 0) idx = i;
        }
        const paper = papers.length > 0 ? papers[idx] : null;
        const compact = LAYOUT.compact && !LAYOUT.portrait;
        // 手机横屏：期号与翻页按钮并入页眉，报纸从页眉下方直接开始；竖屏：页眉下一行翻页
        const sub = LAYOUT.portrait ? `《${gm.scenario.meta.newspaperName}》` : compact && paper ? `第 ${idx + 1} / ${papers.length} 期 · ${paper.year}年${paper.month}月` : `《${gm.scenario.meta.newspaperName}》 · 共 ${papers.length} 期`;
        const hh = pageHeader(parent, w, '新闻报纸', sub, '', isSubView('news') ? () => ui.goBack() : undefined);
        if (!paper) {
            text(parent, PAD, hh + 30, '第一期报纸将在本月结束后出版。', { size: Theme.fs.body, color: Theme.textDim, width: w - PAD * 2 });
            return;
        }
        const go = (i: number) => {
            ui.selection.newsTurn = papers[i].turn;
            ui.renderCenter();
        };
        let top: number;
        if (LAYOUT.portrait) {
            const barY = hh + 6;
            const bh = 34;
            button(parent, PAD, barY, 52, bh, '◀', () => go(idx - 1), { kind: 'quiet', size: Theme.fs.body, disabled: idx <= 0 });
            button(parent, w - PAD - 64 - 8 - 52, barY, 52, bh, '▶', () => go(idx + 1), { kind: 'quiet', size: Theme.fs.body, disabled: idx >= papers.length - 1 });
            button(parent, w - PAD - 64, barY, 64, bh, '最新', () => go(papers.length - 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx === papers.length - 1 });
            const midX = PAD + 60;
            text(parent, midX, barY, `第 ${idx + 1} / ${papers.length} 期 · ${paper.year}年${paper.month}月`, { size: Theme.fs.small, color: Theme.textDim, width: w - PAD - 64 - 8 - 52 - 8 - midX, height: bh, align: 'center', wrap: false, shrink: true });
            top = barY + bh + 6;
        } else if (compact) {
            const bh = hh - 12;
            let bx = w - PAD;
            bx -= 64; button(parent, bx, 4, 64, bh, '最新', () => go(papers.length - 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx === papers.length - 1 });
            bx -= 52; button(parent, bx, 4, 46, bh, '▶', () => go(idx + 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx >= papers.length - 1 });
            bx -= 52; button(parent, bx, 4, 46, bh, '◀', () => go(idx - 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx <= 0 });
            top = hh + 2;
        } else {
            const barY = hh + 8;
            button(parent, PAD, barY, 110, 32, '◀ 上一期', () => go(idx - 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx <= 0 });
            button(parent, PAD + 118, barY, 110, 32, '下一期 ▶', () => go(idx + 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx >= papers.length - 1 });
            button(parent, PAD + 236, barY, 110, 32, '最新一期', () => go(papers.length - 1), { kind: 'quiet', size: Theme.fs.small, disabled: idx === papers.length - 1 });
            text(parent, PAD + 360, barY + 6, `第 ${idx + 1} / ${papers.length} 期 · ${paper.year}年${paper.month}月`, { size: Theme.fs.small, color: Theme.textDim, width: w - PAD * 2 - 360, align: 'right', wrap: false });
            top = barY + 42;
        }
        const sv = scroll(parent, 0, top, w, h - top, 'news-' + paper.turn);
        const pw = Math.min(w - (LAYOUT.portrait ? 16 : PAD * 2), 900);
        const ph = renderNewspaper(gm, sv.content, Math.floor((w - pw) / 2), 6, pw, paper);
        sv.setContentHeight(ph + 24);
    }
}
