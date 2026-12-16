/**
 * NewspaperDialog：每月结束后送达的剧本里的报纸。关闭后回到政府办公室阅读国情报告。
 */
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { button, textCentered } from '../UIKit';
import { openModal, footerY } from './Modal';
import { renderNewspaper } from '../widgets/NewspaperRenderer';

export class NewspaperDialog {
    static open(ui: UIManager, turn: number): void {
        const gm = ui.gm!;
        const paper = gm.state.newspapers.find(p => p.turn === turn);
        if (!paper) return;
        const pending = gm.state.pendingEvents.length;
        openModal(ui, 'paper', {
            width: 860,
            dark: true,
            dismissOnShade: false,
            footer: (f, w, close) => {
                // 窄屏：按钮变窄，说明文字可折成两行
                const bw = Math.min(226, Math.round(w * 0.46));
                const msg = pending > 0 ? `新的月份开始了：${pending} 份公文等待批示。` : '新的月份开始了。';
                const tw = w - bw - 52;
                textCentered(f, 20, 0, tw, footerY(f, 0) * 2, msg, { size: Theme.fs.small, color: Theme.textOnDark, lineHeight: 19 });
                button(f, w - bw - 20, footerY(f, 40), bw, 40, '阅读国情报告  ▸', () => { close(); ui.openView('office'); }, { kind: 'primary', size: Theme.fs.body });
            },
        }, (c, w) => {
            const h = renderNewspaper(gm, c, 16, 16, w - 32, paper);
            return h + 32;
        }, () => NewspaperDialog.open(ui, turn));
    }
}
