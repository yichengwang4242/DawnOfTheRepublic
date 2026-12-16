/**
 * EventDialog：公文批阅——事件描述、史料注释、2–4 个方案（成本、提示、不可选原因），
 * 批示后显示即时结果，并可直接翻到下一份公文。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import type { ActionResult, EventDef, PendingEvent } from '../../core/types';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { makeNode, drawRect, text, button, stamp, clickable, setRect, paintOf, textCentered, textWidth } from '../UIKit';
import { openModal, ModalHandle, confirmModal, footerY, footerBtnW } from './Modal';
import { fmtMoney } from '../../core/Format';
import { ORIGIN_NAMES, deltaGood } from '../Present';

export class EventDialog {
    static open(ui: UIManager, uid: number): void {
        const gm = ui.gm!;
        const pe = gm.state.pendingEvents.find(p => p.uid === uid);
        if (!pe) return;
        const def = gm.scenario.eventMap[pe.eventId];
        const d = gm.ctx.date;
        let handle: ModalHandle | null = null;
        handle = openModal(ui, 'event', {
            width: 720,
            title: `公文 · ${def.title}`,
            subtitle: `${d.year}年${d.month}月 · 第 ${pe.uid} 号`,
            footer: (f, w, close) => {
                const bw = footerBtnW(w, 176, 0.42);
                button(f, w - bw - 20, footerY(f, 38), bw, 38, '暂缓批示', close, { kind: 'paper', size: Theme.fs.body });
                const tw = w - bw - 56;
                const msg = textWidth('公文须在本月结束前批示。', Theme.fs.small) <= tw ? '公文须在本月结束前批示。' : '须在本月内批示。';
                textCentered(f, 20, 0, tw, footerY(f, 0) * 2, msg, { size: Theme.fs.small, color: Theme.textInkDim, lineHeight: 19 });
            },
        }, (c, w) => EventDialog.buildOptions(ui, c, w, pe, def, (r, optText) => EventDialog.showResult(ui, handle!, def, optText, r)), () => EventDialog.open(ui, uid));
    }

    static buildOptions(ui: UIManager, c: Node, w: number, pe: PendingEvent, def: EventDef, onResolved: (r: ActionResult, optText: string) => void): number {
        const gm = ui.gm!;
        const iw = w - 40;
        let y = 14;
        const s1 = stamp(c, 20, y, def.category, Theme.red);
        stamp(c, 20 + s1.boxW + 6, y, ORIGIN_NAMES[pe.origin] || pe.origin, pe.origin === 'crisis' || def.priority === 'crisis' ? Theme.red : Theme.textInkDim);
        y += s1.h + 10;
        const desc = text(c, 20, y, gm.ctx.events.describe(def), { size: Theme.fs.body, color: Theme.textInk, width: iw, lineHeight: 26 });
        y += desc.h + 10;
        if (def.historical) {
            const hn = text(c, 34, y, '史料：' + def.historical, { size: Theme.fs.small, color: Theme.textInkDim, italic: true, width: iw - 28 });
            const g = paintOf(makeNode('bar', c, 20, y, 3, hn.h));
            drawRect(g, 0, 0, 3, hn.h, Theme.copper, null);
            y += hn.h + 12;
        }
        text(c, 20, y, '可选方案', { size: Theme.fs.h3, color: Theme.red, bold: true });
        y += 30;
        // 手机横屏：方案并排成列，一屏内看全所有选择（4 个方案时 2×2）
        const n = def.options.length;
        const cols = LAYOUT.compact && iw >= 560 && n > 1 ? (n === 4 ? 2 : Math.min(3, n)) : 1;
        const gap = 10;
        const cw = cols > 1 ? Math.floor((iw - gap * (cols - 1)) / cols) : iw;
        const tw = cw - 28;
        let row: { h: number; setH: (h: number) => void }[] = [];
        const flushRow = () => {
            const mh = Math.max(...row.map(r => r.h));
            row.forEach(r => r.setH(mh));
            y += mh + 10;
            row = [];
        };
        def.options.forEach((opt, i) => {
            const st = gm.ctx.events.optionStatus(def, opt);
            const col = i % cols;
            const bx = 20 + col * (cw + gap);
            const rowY = y;
            const box = makeNode('opt', c, bx, rowY, cw, 10);
            const g = paintOf(box);
            let by = 10;
            const tt = text(box, 14, by, opt.text, { size: Theme.fs.h3, color: st.available ? Theme.textInk : Theme.textInkDim, bold: true, width: tw });
            by += tt.h + 4;
            if (opt.description) {
                const dd = text(box, 14, by, opt.description, { size: Theme.fs.small, color: st.available ? Theme.textInk : Theme.textInkDim, width: tw });
                by += dd.h + 4;
            }
            const costs: string[] = [];
            if (opt.pcCost) costs.push(`政治资本 −${opt.pcCost}`);
            if (opt.fiscalCost) costs.push(`国库 −${fmtMoney(opt.fiscalCost)}`);
            if (costs.length > 0) {
                const ct = text(box, 14, by, '代价：' + costs.join('　'), { size: Theme.fs.small, color: Theme.red, bold: true, width: tw });
                by += ct.h + 2;
            }
            if (opt.hint) {
                const ht = text(box, 14, by, '幕僚意见：' + opt.hint, { size: Theme.fs.small, color: Theme.textInkDim, italic: true, width: tw });
                by += ht.h + 2;
            }
            if (!st.available) {
                const rt = text(box, 14, by, '✗ ' + st.reasons.join('；'), { size: Theme.fs.small, color: Theme.bad, width: tw });
                by += rt.h + 2;
            }
            by += 8;
            let boxH = by;
            const paint = (hover: boolean) => {
                g.clear();
                const fill = !st.available ? Theme.paperDark : hover ? Theme.paperDark : Theme.paper;
                drawRect(g, 0, 0, cw, boxH, fill, st.available ? Theme.textInk : Theme.paperLine, 1);
                if (st.available) drawRect(g, 0, 0, 4, boxH, hover ? Theme.red : Theme.copper, null);
            };
            const hit = makeNode('hit', box, 0, 0, cw, by);
            if (st.available) {
                const resolve = () => {
                    const r = gm.resolveEvent(pe.uid, opt.id);
                    if (!r.ok) { ui.toast(r.message, true); return; }
                    ui.autosave();
                    onResolved(r, opt.text);
                };
                // 手机：先确认再批示，避免滑动时误触
                clickable(hit, () => {
                    if (LAYOUT.compact) {
                        paint(true);
                        confirmModal(ui, '确认批示', `采纳方案：${opt.text}${costs.length > 0 ? `\n代价：${costs.join('　')}` : ''}`, '批示', resolve);
                    } else {
                        resolve();
                    }
                }, { onEnter: () => paint(true), onLeave: () => paint(false) });
            }
            row.push({
                h: by,
                setH: (hh: number) => {
                    boxH = hh;
                    setRect(box, bx, rowY, cw, hh);
                    setRect(hit, 0, 0, cw, hh);
                    paint(false);
                },
            });
            if (col === cols - 1 || i === n - 1) flushRow();
        });
        return y + 8;
    }

    static showResult(ui: UIManager, handle: ModalHandle, def: EventDef, optText: string, r: ActionResult): void {
        const gm = ui.gm!;
        if (gm.state.phase !== 'playing') {
            handle.close();
            return;
        }
        const next = gm.state.pendingEvents[0];
        handle.rebuild((c, w) => {
            const iw = w - 40;
            let y = 16;
            text(c, 20, y, '已批示', { size: Theme.fs.small, color: Theme.red, bold: true });
            y += 24;
            const t = text(c, 20, y, optText, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: iw });
            y += t.h + 14;
            text(c, 20, y, '即时影响', { size: Theme.fs.body, color: Theme.red, bold: true });
            y += 28;
            // 剧情标记是内部记账，不给玩家看
            const shown = r.changes.filter(ch => !ch.target.startsWith('flag.'));
            if (shown.length === 0) {
                const e = text(c, 20, y, '没有立即可见的变化；影响将在后续月份显现。', { size: Theme.fs.small, color: Theme.textInkDim, width: iw });
                y += e.h + 6;
            }
            for (const ch of shown) {
                const p = ch.target.split('.');
                let good: boolean | null;
                if (p[0] === 'state') good = deltaGood(p[1], ch.delta);
                else good = p[2] === 'radicalism' ? ch.delta < 0 : ch.delta > 0;
                text(c, 20, y, ch.label, { size: Theme.fs.small, color: Theme.textInk, width: iw * 0.6, wrap: false });
                text(c, 20 + iw * 0.6, y, ch.text, { size: Theme.fs.small, color: good === null ? Theme.textInkDim : good ? Theme.good : Theme.bad, bold: true, width: iw * 0.4, align: 'right', wrap: false });
                const g = paintOf(makeNode('l', c, 20, y + 22, iw, 1));
                drawRect(g, 0, 0, iw, 1, Theme.paperDark, null);
                y += 26;
            }
            y += 10;
            const note = text(c, 20, y, '许多决定的后果并不会立刻显现：持续性效果将在月末结算，部分决定还会在数月后引出新的局面。', { size: Theme.fs.small, color: Theme.textInkDim, italic: true, width: iw });
            y += note.h + 16;
            return y;
        }, {
            title: `公文 · ${def.title}`,
            footer: (f, w, close) => {
                const by = footerY(f, 38);
                if (next) {
                    const bw = footerBtnW(w, 216, 0.55);
                    const bw2 = Math.min(140, w - 40 - 12 - bw);
                    button(f, w - bw - 20, by, bw, 38, `下一份公文（剩 ${gm.state.pendingEvents.length}）▸`, () => { close(); ui.openEvent(next.uid); }, { kind: 'primary', size: Theme.fs.body });
                    button(f, 20, by, bw2, 38, '归档', close, { kind: 'paper', size: Theme.fs.body });
                } else {
                    const bw = footerBtnW(w, 176, 0.42);
                    button(f, w - bw - 20, by, bw, 38, '归档', close, { kind: 'primary', size: Theme.fs.body });
                    textCentered(f, 20, 0, w - bw - 56, footerY(f, 0) * 2, '本月公文已全部批示。', { size: Theme.fs.small, color: Theme.good, lineHeight: 19 });
                }
            },
        });
    }
}
