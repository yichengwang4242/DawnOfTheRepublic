import { languageButton } from '../../core/Locale';
/**
 * MenuDialog：存档与菜单——手动存档、读取存档、回到标题、重新开始。
 */
import type { UIManager } from '../UIManager';
import { AUTO_SLOT, MANUAL_SLOT } from '../ViewIds';
import { SaveSystem } from '../../core/SaveSystem';
import { Theme } from '../Theme';
import { button, text } from '../UIKit';
import { openModal } from './Modal';

export class MenuDialog {
    static open(ui: UIManager): void {
        const gm = ui.gm;
        if (!gm) return;
        const mSlot = SaveSystem.slotFor(MANUAL_SLOT, gm.state.scenarioId);
        const aSlot = SaveSystem.slotFor(AUTO_SLOT, gm.state.scenarioId);
        const manual = ui.saves.meta(mSlot);
        const auto = ui.saves.meta(aSlot);
        const handle = openModal(ui, 'menu', { width: 460, title: '存档与菜单', dismissOnShade: true }, (c, w) => {
            const bw = w - 60;
            let y = 18;
            const d = gm.ctx.date;
            const info = text(c, 30, y, `当前：${d.year}年${d.month}月（第 ${gm.state.turn} 回合）· 种子 ${gm.state.seed}`, { size: Theme.fs.small, color: Theme.textInkDim, width: bw });
            y += info.h + 8;
            button(c, 30, y, bw, 44, '保存到手动存档', () => {
                const ok = ui.saves.save(mSlot, gm.state, `${gm.ctx.mode.name} · ${d.year}年${d.month}月`);
                if (!ok) { ui.toast("保存失败，请检查本机存储空间", true); return; }
                ui.toast(`已保存：${d.year}年${d.month}月（第 ${gm.state.turn} 回合）`);
                handle.close();
            }, { kind: 'primary', size: Theme.fs.body, sub: manual ? `将覆盖：${manual.label} · 第 ${manual.turn} 回合` : '尚无手动存档' });
            y += 54;
            button(c, 30, y, bw, 44, '读取手动存档', () => {
                handle.close();
                ui.loadSlot(mSlot).then(ok => { if (ok) ui.toast('已读取手动存档'); });
            }, { kind: 'normal', size: Theme.fs.body, disabled: !manual, sub: manual ? `${manual.label} · 第 ${manual.turn} 回合` : '无' });
            y += 54;
            const note = text(c, 30, y, `每月结束及每次决定后自动存档（${auto ? auto.label : '无'}）。存档保存在本机，不会上传。`, { size: Theme.fs.tiny, color: Theme.textInkDim, width: bw });
            y += note.h + 12;
            button(c, 30, y, bw, 40, languageButton(), () => { handle.close(); ui.toggleLanguage(); }, { kind: 'paper', size: Theme.fs.body });
            y += 48;
            button(c, 30, y, bw, 40, '重看新手引导', () => { handle.close(); ui.guide.reset(); }, { kind: 'paper', size: Theme.fs.body });
            y += 48;
            button(c, 30, y, bw, 40, '回到标题界面', () => { handle.close(); ui.showTitle(); }, { kind: 'paper', size: Theme.fs.body });
            y += 48;
            button(c, 30, y, bw, 40, '开发者调试面板', () => { handle.close(); ui.openDebug(); }, { kind: 'paper', size: Theme.fs.body });
            y += 48;
            button(c, 30, y, bw, 40, '关闭', () => handle.close(), { kind: 'paper', size: Theme.fs.body });
            y += 58;
            return y;
        }, () => MenuDialog.open(ui));
    }
}
