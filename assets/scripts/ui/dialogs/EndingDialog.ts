/**
 * EndingDialog：结局——结局名称、描述、尾声、执政总结，以及各结局的综合评分（说明结局由多项因素共同决定）。
 */

import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { button, text, makeNode, drawRect, meter, paintOf } from '../UIKit';
import { openModal, footerY } from './Modal';

export class EndingDialog {
    static open(ui: UIManager): void {
        const gm = ui.gm!;
        const e = gm.state.ending;
        if (!e) return;
        const toneCol = e.tone === 'good' ? Theme.good : e.tone === 'bad' ? Theme.bad : Theme.copper;
        const handle = openModal(ui, 'ending', {
            width: 780,
            title: e.early ? '执政提前终结' : gm.ctx.mode.endTitle,
            subtitle: `第 ${e.turn} 回合`,
            footer: (f, w, close) => {
                const bw = Math.floor((w - 40 - 20) / 3);
                const by = footerY(f, 40);
                button(f, 20, by, bw, 40, bw < 130 ? '历史档案' : '查看历史档案', () => { close(); ui.selection.archiveTab = 'charts'; ui.openView('archive'); }, { kind: 'paper', size: Theme.fs.body });
                button(f, 30 + bw, by, bw, 40, '回到标题', () => { close(); ui.showTitle(); }, { kind: 'paper', size: Theme.fs.body });
                button(f, 40 + bw * 2, by, bw, 40, '新的执政', () => { close(); ui.startNewGame(1 + Math.floor(Math.random() * 999999), gm.state.mode); }, { kind: 'primary', size: Theme.fs.body });
            },
        }, (c, w) => {
            const iw = w - 48;
            let y = 18;
            text(c, 24, y, '结局', { size: Theme.fs.small, color: toneCol, bold: true });
            y += 22;
            const nm = text(c, 24, y, e.name, { size: Theme.fs.h1 + 6, color: Theme.textInk, bold: true, width: iw, lineHeight: 44 });
            y += nm.h + 8;
            const g = paintOf(makeNode('l', c, 24, y, iw, 3));
            drawRect(g, 0, 0, iw, 3, toneCol, null);
            y += 14;
            const d = text(c, 24, y, e.description, { size: Theme.fs.body, color: Theme.textInk, width: iw, lineHeight: 26 });
            y += d.h + 12;
            const ep = text(c, 40, y, e.epilogue, { size: Theme.fs.body, color: Theme.textInkDim, italic: true, width: iw - 32, lineHeight: 26 });
            const bar = paintOf(makeNode('bar', c, 24, y, 3, ep.h));
            drawRect(bar, 0, 0, 3, ep.h, Theme.copper, null);
            y += ep.h + 18;

            // 从实际档案提取开局、重大转折与最后一次决策，避免虚构因果。
            const choices = gm.ctx.history.allDecisions();
            const important = choices.filter(x => gm.scenario.eventMap[x.eventId]?.historical);
            const pivot = important[Math.floor(important.length / 2)];
            const moments = [choices[0], pivot, choices[choices.length - 1]]
                .filter((x, i, a) => x && a.indexOf(x) === i);
            if (moments.length) {
                text(c, 24, y, '执政回望', { size: Theme.fs.h3, color: Theme.red, bold: true });
                y += 30;
                for (const item of moments) {
                    const date = gm.ctx.dateOf(item.turn);
                    const line = text(c, 24, y, date.year + '年' + date.month + '月　' + item.title + ' · ' + item.optionText,
                        { size: Theme.fs.body, color: Theme.textInk, width: iw });
                    y += line.h + 8;
                }
                y += 8;
            }
            text(c, 24, y, '执政总结', { size: Theme.fs.h3, color: Theme.red, bold: true });
            y += 30;
            for (const hl of e.highlights) {
                const t = text(c, 24, y, '▪ ' + hl, { size: Theme.fs.small, color: Theme.textInk, width: iw });
                y += t.h + 4;
            }
            y += 14;
            text(c, 24, y, '史家评议：各种可能结局的契合程度', { size: Theme.fs.h3, color: Theme.red, bold: true });
            y += 30;
            // 契合度为 0–1，显示为 0–100
            const maxScore = Math.max(0.01, ...e.scores.map(s => s.score));
            const pct = (v: number) => String(Math.round(v * 100));
            for (const sc of e.scores) {
                const isMe = sc.id === e.id;
                text(c, 24, y, sc.name, { size: Theme.fs.small, color: isMe ? Theme.textInk : Theme.textInkDim, bold: isMe, width: Math.min(220, iw - 125), wrap: false, shrink: true });
                if (iw > 400) meter(c, 250, y + 7, iw - 360, 6, sc.score / maxScore, isMe ? toneCol : Theme.paperLine, Theme.paperDark);
                text(c, iw - 100, y, sc.eligible ? pct(sc.score) : `${pct(sc.score)}（条件未满足）`, { size: Theme.fs.tiny, color: Theme.textInkDim, width: 124, align: 'right', wrap: false, shrink: true });
                y += 24;
            }
            y += 8;
            const note = text(c, 24, y, '结局由经济、财政、社会稳定、合法性、民主制度与各阶层态度等多项因素综合判定；部分结局还要求满足特定条件。', { size: Theme.fs.tiny, color: Theme.textInkDim, italic: true, width: iw });
            y += note.h + 18;
            return y;
        }, () => EndingDialog.open(ui));
        void handle;
    }
}
