/**
 * NavBar：左侧导航。
 *  - 桌面：六个档案夹式标签页，底部为存档菜单与开发者调试入口；
 *  - 手机横屏：窄竖条，标签只显示短名与角标，底部为“结束本月”（左手拇指可及）；
 *  - 竖屏：屏幕底部，上为本月状态与“结束本月”，下为标签栏（拇指可及）。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { LAYOUT, navViews, tabOf } from '../ViewIds';
import { Theme } from '../Theme';
import { clearChildren, drawRect, text, hotspot, makeNode, button, paintOf } from '../UIKit';

export class NavBar {
    private node: Node | null = null;
    private w = 0;
    private h = 0;

    constructor(private ui: UIManager) {}

    build(node: Node, w: number, h: number): void {
        this.node = node;
        this.w = w;
        this.h = h;
        this.update();
    }

    update(): void {
        const node = this.node;
        const gm = this.ui.gm;
        if (!node || !node.isValid || !gm) return;
        clearChildren(node);
        if (LAYOUT.portrait) {
            this.updateTabs(node);
            return;
        }
        if (LAYOUT.compact) {
            this.updateRail(node);
            return;
        }
        const w = this.w, h = this.h;
        const bg = paintOf(makeNode('bg', node, 0, 0, w, h));
        drawRect(bg, 0, 0, w, h, Theme.green, null);
        drawRect(bg, w - 1, 0, 1, h, Theme.ink, null);

        const views = navViews();
        const itemH = Math.min(58, Math.max(44, (h - 120) / views.length));
        let y = 10;
        for (const v of views) {
            const active = this.ui.view === v.id;
            const item = makeNode('nav_' + v.id, node, 0, y, w, itemH);
            this.ui.guide.anchor('tab.' + v.id, item);
            const g = paintOf(item);
            const paint = (hover: boolean) => {
                g.clear();
                if (active) {
                    drawRect(g, 8, 2, w - 8, itemH - 4, Theme.paper, null);
                    drawRect(g, 8, 2, 4, itemH - 4, Theme.red, null);
                } else if (hover) {
                    drawRect(g, 8, 2, w - 16, itemH - 4, Theme.greenLight, null);
                }
            };
            paint(false);
            text(item, 22, itemH / 2 - 19, v.name, { size: Theme.fs.h3, color: active ? Theme.textInk : Theme.paper, bold: true });
            const hint = v.id === 'news' && this.ui.scenario ? `《${this.ui.scenario.meta.newspaperName}》` : v.hint;
            text(item, 22, itemH / 2 + 3, hint, { size: Theme.fs.tiny, color: active ? Theme.textInkDim : Theme.textDim, width: w - 30, wrap: false });
            // 待办数字
            let badge = 0;
            if (v.id === 'office') badge = gm.state.pendingEvents.length;
            if (badge > 0) {
                const bx = w - 36;
                const by = itemH / 2 - 19;
                const bg2 = paintOf(makeNode('badge', item, bx, by, 22, 20));
                drawRect(bg2, 0, 0, 22, 20, Theme.red, null);
                text(item, bx, by, String(badge), { size: Theme.fs.small, color: Theme.paper, bold: true, width: 22, wrap: false, align: 'center', height: 20 });
            }
            hotspot(item, 0, 0, w, itemH, () => this.ui.openView(v.id), {
                onEnter: () => { if (!active) paint(true); },
                onLeave: () => { if (!active) paint(false); },
            });
            y += itemH + 2;
        }

        // 底部按钮
        const bw = w - 20;
        button(node, 10, h - 92, bw, 36, '存档与菜单', () => this.ui.openMenu(), { kind: 'quiet', size: Theme.fs.small });
        button(node, 10, h - 48, bw, 36, '开发者调试', () => this.ui.openDebug(), { kind: 'quiet', size: Theme.fs.small });
    }

    /** 手机竖条导航 */
    private updateRail(node: Node): void {
        const gm = this.ui.gm!;
        const s = gm.state;
        const fullW = this.w, h = this.h;
        const bg = paintOf(makeNode('bg', node, 0, 0, fullW, h));
        drawRect(bg, 0, 0, fullW, h, Theme.green, null);
        drawRect(bg, fullW - 1, 0, 1, h, Theme.ink, null);
        // 刘海一侧只铺底色，按钮放在安全区内
        const ox = LAYOUT.padL;
        const w = fullW - ox;

        const views = navViews();
        const endH = 58;
        const bottomPad = LAYOUT.padB + 8;
        const listH = h - endH - bottomPad - 12;
        const itemH = Math.max(34, Math.min(50, Math.floor(listH / views.length) - 2));
        let y = 6;
        for (const v of views) {
            const active = tabOf(this.ui.view) === v.id;
            const item = makeNode('nav_' + v.id, node, ox, y, w, itemH);
            this.ui.guide.anchor('tab.' + v.id, item);
            const g = paintOf(item);
            if (active) {
                drawRect(g, 4, 1, w - 4, itemH - 2, Theme.paper, null);
                drawRect(g, 4, 1, 4, itemH - 2, Theme.red, null);
            }
            text(item, 8, 0, v.short, { size: Theme.fs.body, color: active ? Theme.textInk : Theme.paper, bold: true, width: w - 12, height: itemH, align: 'center', wrap: false, shrink: true });
            // 角标：待批公文数 / 危机数
            let badge = '';
            let badgeCol = Theme.red;
            if (v.id === 'office' && s.pendingEvents.length > 0) badge = String(s.pendingEvents.length);
            if (v.id === 'state' && s.warnings.length > 0) {
                badge = String(s.warnings.length);
                badgeCol = s.warnings.some(x => x.level === 'critical') ? Theme.red : Theme.warn;
            }
            if (badge) {
                const bs = 18;
                const bx = w - bs - 3;
                const bgb = paintOf(makeNode('badge', item, bx, 2, bs, bs));
                drawRect(bgb, 0, 0, bs, bs, badgeCol, Theme.ink, 1);
                text(item, bx, 2, badge, { size: Theme.fs.tiny, color: Theme.paper, bold: true, width: bs, height: bs, wrap: false, align: 'center' });
            }
            hotspot(item, 0, 0, w, itemH, () => this.ui.openView(v.id));
            y += itemH + 2;
        }

        // 结束本月
        const by = h - endH - bottomPad;
        const bw = w - 10;
        if (s.phase === 'playing') {
            const pending = s.pendingEvents.length;
            this.ui.guide.anchor('action', button(node, ox + 5, by, bw, endH, '结束本月', () => this.ui.endTurn(), {
                kind: pending > 0 ? 'normal' : 'danger',
                size: Theme.fs.body,
                sub: pending > 0 ? `待批 ${pending}` : `剩 ${gm.maxTurns - s.turn + 1} 个月`,
            }).node);
        } else {
            button(node, ox + 5, by, bw, endH, '主菜单', () => this.ui.showTitle(), { kind: 'normal', size: Theme.fs.body });
        }
    }

    /** 竖屏底部：本月状态 + “结束本月”，以及标签栏 */
    private updateTabs(node: Node): void {
        const gm = this.ui.gm!;
        const s = gm.state;
        const w = this.w, h = this.h;
        const aH = LAYOUT.actionH, tH = LAYOUT.tabH;
        const x0 = LAYOUT.padL, x1 = w - LAYOUT.padR;
        const bg = paintOf(makeNode('bg', node, 0, 0, w, h));
        // 本月状态条（深色），标签栏（深绿），各自铺满整宽
        drawRect(bg, 0, 0, w, aH, Theme.ink, null);
        drawRect(bg, 0, 0, w, 2, Theme.copper, null);
        drawRect(bg, 0, aH, w, h - aH, Theme.green, null);
        drawRect(bg, 0, aH, w, 1, Theme.ink, null);

        // 本月状态与“结束本月”
        const pending = s.pendingEvents.length;
        const bw = Math.min(170, Math.round((x1 - x0) * 0.42));
        const bx = x1 - bw - 10;
        let note: string;
        let noteCol = Theme.textOnDark;
        if (s.phase !== 'playing') {
            note = '执政已经结束';
        } else if (pending > 0) {
            note = `待批公文 ${pending} 份`;
            noteCol = Theme.badOnDark;
        } else {
            const dv = gm.ctx.country.derived();
            note = `公文已批完 · 改革 ${gm.ctx.policies.reformsThisTurn()}/${dv.maxReforms}`;
            noteCol = Theme.goodOnDark;
        }
        const left = s.phase === 'playing' ? `还剩 ${gm.maxTurns - s.turn + 1} 个月` : '';
        text(node, x0 + 12, 7, note, { size: Theme.fs.body, color: noteCol, bold: true, width: bx - x0 - 20, wrap: false, shrink: true, height: 22 });
        if (left) text(node, x0 + 12, 28, left, { size: Theme.fs.tiny, color: Theme.textDim, width: bx - x0 - 20, wrap: false, shrink: true, height: 18 });
        if (s.phase === 'playing') {
            this.ui.guide.anchor('action', button(node, bx, 7, bw, aH - 13, pending > 0 ? '批阅公文' : '结束本月', () => this.ui.endTurn(), {
                kind: pending > 0 ? 'normal' : 'danger',
                size: Theme.fs.h3,
            }).node);
        } else {
            button(node, bx, 7, bw, aH - 13, '主菜单', () => this.ui.showTitle(), { kind: 'normal', size: Theme.fs.h3 });
        }

        // 标签栏
        const views = navViews();
        const tw = (x1 - x0) / views.length;
        views.forEach((v, i) => {
            const active = tabOf(this.ui.view) === v.id;
            const tx = x0 + i * tw;
            const item = makeNode('tab_' + v.id, node, tx, aH, tw, tH);
            this.ui.guide.anchor('tab.' + v.id, item);
            const g = paintOf(item);
            if (active) {
                drawRect(g, 2, 1, tw - 4, tH - 2, Theme.paper, null);
                drawRect(g, 2, 1, tw - 4, 3, Theme.red, null);
            }
            text(item, 0, 0, v.short, { size: Theme.fs.body, color: active ? Theme.textInk : Theme.paper, bold: true, width: tw, height: tH, align: 'center', wrap: false, shrink: true });
            let badge = '';
            let badgeCol = Theme.red;
            if (v.id === 'office' && s.pendingEvents.length > 0) badge = String(s.pendingEvents.length);
            if (v.id === 'state' && s.warnings.length > 0) {
                badge = String(s.warnings.length);
                badgeCol = s.warnings.some(x => x.level === 'critical') ? Theme.red : Theme.warn;
            }
            if (badge) {
                const bs = 18;
                const bbx = tw - bs - 4;
                const bgb = paintOf(makeNode('badge', item, bbx, 5, bs, bs));
                drawRect(bgb, 0, 0, bs, bs, badgeCol, Theme.ink, 1);
                text(item, bbx, 5, badge, { size: Theme.fs.tiny, color: Theme.paper, bold: true, width: bs, height: bs, wrap: false, align: 'center' });
            }
            hotspot(item, 0, 0, tw, tH, () => this.ui.openView(v.id));
        });
    }
}
