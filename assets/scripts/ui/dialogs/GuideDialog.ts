/**
 * GuideDialog：总理就职须知——第一次进入游戏时出现，菜单里可随时重看。
 * 一屏讲清：你的目标、每个月做的三件事、三种相互牵制的压力、五条会让游戏提前结束的红线。
 */
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { text, button, textWidth } from '../UIKit';
import { sectionTitle } from '../views/ViewKit';
import { openModal, footerY, footerBtnW } from './Modal';
import { LAYOUT } from '../ViewIds';
import { term } from '../../core/ScenarioTerms';
import { localize } from '../../core/Locale';

const STEPS: [string, string][] = [
    ['① 批阅公文', '每个方案都有代价，月底前必须作出决定。'],
    ['② 推行政策', '可选。花政治资本推行改革，几个月后见效。'],
    ['③ 结束本月', '月底的报纸会告诉你这些决定的后果。'],
];

const PRESSURES: [string, string][] = [
    ['钱', '国库空虚、赤字巨大。印钞能救急，但会引发通胀。'],
    ['人', '六个社会阶层诉求冲突，讨好一方就会得罪另一方。'],
    ['秩序', '合法性和社会稳定是共和国的底线。'],
];

export class GuideDialog {
    static open(ui: UIManager): void {
        const gm = ui.gm;
        if (!gm) return;
        const total = gm.maxTurns;
        const mode = gm.ctx.mode;
        const end = gm.ctx.dateOf(total);
        openModal(ui, 'guide', {
            width: 560,
            title: term('guideTitle', '总理就职须知'),
            closable: false,
            onClose: () => {
                ui.guide.markSeen(ui.guide.introId());
                ui.guide.queueCheck();
            },
            footer: (f, w, close) => {
                const bw = footerBtnW(w, 150, 0.44);
                const by = footerY(f, 40);
                button(f, 20, by, bw, 40, '跳过所有提示', () => { ui.guide.skipAll(); close(); }, { kind: 'paper', size: Theme.fs.small });
                button(f, w - 20 - bw, by, bw, 40, '开始执政', close, { kind: 'primary', size: Theme.fs.body });
            },
        }, (c, w) => {
            const x = 20;
            const iw = w - 40;
            let y = 14;
            const body = (str: string, o: { color?: any; bold?: boolean; size?: number; x?: number; w?: number } = {}) => {
                const t = text(c, o.x !== undefined ? o.x : x, y, str, { size: o.size || Theme.fs.body, color: o.color || Theme.textInk, bold: o.bold, width: o.w || iw, lineHeight: 24 });
                y += t.h;
            };

            y = sectionTitle(c, x, y, iw, '你的任务');
            const gd = gm.scenario.meta.guide || {};
            const mission = gd.mission || '你接手了一个刚刚战败、濒临破产的共和国。带领它走完 {months} 个月，撑到 {endYear}年{endMonth}月。';
            body(mission.replace('{months}', String(total)).replace('{endYear}', String(end.year)).replace('{endMonth}', String(end.month)));
            y += 4;
            if (mode.finale) {
                body(mode.finale, { bold: true });
                y += 4;
            }
            body('没有分数：结局取决于你最后留下一个怎样的国家。', { color: Theme.textInkDim, size: Theme.fs.small });
            y += 14;

            y = sectionTitle(c, x, y, iw, '每个月做三件事');
            const labW = 96;
            for (const [k, v] of STEPS) {
                const top = y;
                const lab = text(c, x, top, k, { size: Theme.fs.body, color: Theme.red, bold: true, width: labW - 6, lineHeight: 24 });
                body(v, { x: x + labW, w: iw - labW });
                y = Math.max(y, top + lab.h) + 6;
            }
            y += 8;

            y = sectionTitle(c, x, y, iw, '三种相互牵制的压力');
            const pressures = gd.pressures || PRESSURES;
            // 标签栏至少放得下最长的单词，英文标签（如 February）才不会从中间断开
            const pW = Math.max(52, ...pressures.map(([k]) => Math.max(...localize(k).split(' ').map(t => Math.ceil(textWidth(t, Theme.fs.body) * 1.1) + 10))));
            for (const [k, v] of pressures) {
                const top = y;
                const lab = text(c, x, top, k, { size: Theme.fs.body, color: Theme.textInk, bold: true, width: pW, lineHeight: 24 });
                body(v, { x: x + pW, w: iw - pW });
                y = Math.max(y, top + lab.h) + 6;
            }
            y += 8;

            y = sectionTitle(c, x, y, iw, gd.redLinesTitle || '五条红线');
            body(gd.redLines || '合法性崩溃、议会倒阁、货币崩溃、内战、军人政变——任何一条持续越线数月，共和国就会提前覆灭。');
            y += 4;
            body(LAYOUT.compact ? '出现危机时，「国势」标签会亮起角标，并告诉你还剩几个月。' : '出现危机时，右侧栏的「危机预警」会告诉你还剩几个月。', { color: Theme.textInkDim, size: Theme.fs.small });
            y += 14;
            body('小技巧：点按任何数字，都能看到它为什么变化。', { color: Theme.textInkDim, size: Theme.fs.small });
            y += 16;
            return y;
        }, () => GuideDialog.open(ui));
    }
}
