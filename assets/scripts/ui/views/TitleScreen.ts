import { languageButton, localize } from '../../core/Locale';
/**
 * TitleScreen：标题界面——新的执政（可选短局或完整五年，以及随机种子）、继续自动存档、读取手动存档。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { AUTO_SLOT, MANUAL_SLOT, LAYOUT } from '../ViewIds';
import { SaveSystem } from '../../core/SaveSystem';
import { Theme } from '../Theme';
import { makeNode, drawRect, text, button, paintOf, scroll } from '../UIKit';
import { scenarioModes, defaultModeId } from '../../core/Modes';
import type { GameModeDef } from '../../core/types';

let chosenSeed = 1 + Math.floor(Math.random() * 999999);
/** 新局的模式（短局 / 完整）；每次启动默认用剧本的默认模式 */
let chosenMode: string | null = null;

export class TitleScreen {
    /** 当前所选剧本的存档位 */
    static slot(ui: UIManager, base: string): string {
        return SaveSystem.slotFor(base, ui.scenario ? ui.scenario.meta.id : '');
    }

    /** 当前选中的模式（剧本未加载时为 null） */
    private static mode(ui: UIManager): GameModeDef | null {
        const sc = ui.scenario;
        if (!sc) return null;
        const list = scenarioModes(sc);
        if (!chosenMode || !list.some(m => m.id === chosenMode)) chosenMode = defaultModeId(sc);
        return list.find(m => m.id === chosenMode) || list[0];
    }

    /** 副标题与简介随所选模式变化 */
    private static subtitle(ui: UIManager): string {
        const sc = ui.scenario;
        const m = TitleScreen.mode(ui);
        return sc ? (m && m.subtitle) || sc.meta.subtitle : '';
    }

    /** 三种布局共用同一个入口。小屏将国名和年份分行，保留足够的触控区域；按钮太窄时排成两行。 */
    private static scenarioRow(ui: UIManager, parent: Node, x: number, y: number, w: number): number {
        const list = ui.scenarioIndex;
        if (list.length < 2) return 0;
        const gap = 6;
        let cols = list.length;
        if ((w - gap * (cols - 1)) / cols < 96 && cols > 3) cols = Math.ceil(cols / 2);
        const bw = (w - gap * (cols - 1)) / cols;
        const h = LAYOUT.compact ? 52 : 42;
        list.forEach((e, i) => {
            const selected = ui.scenario?.meta.id === e.id;
            // Split after translating, so the short English name ("France", "1848") is the one shown.
            const parts = localize(e.name).split(/\s*·\s*/);
            const split = bw < 145 && parts.length === 2;
            button(parent, x + (i % cols) * (bw + gap), y + Math.floor(i / cols) * (h + gap), bw, h, split ? parts[0] : e.name,
                () => { void ui.selectScenario(e.id); }, {
                    kind: selected ? 'stamp' : 'paper', size: Theme.fs.body,
                    sub: split ? parts[1] : undefined,
                });
        });
        const rows = Math.ceil(list.length / cols);
        return rows * h + (rows - 1) * gap + 10;
    }

    /** 标题页简介随可用高度滚动，操作区始终留在屏内。 */
    private static summary(ui: UIManager, parent: Node, width: number, height: number): void {
        if (height < 24) return;
        const entry = ui.scenarioIndex.find(e => e.id === ui.scenario?.meta.id);
        const goal = TitleScreen.mode(ui)?.goal || '';
        const body = (entry?.description || '') + (goal ? '\n' + goal : '');
        const area = scroll(parent, 0, 0, width, height);
        const t = text(area.content, 0, 0, body, {
            size: Theme.fs.small, color: Theme.textInk, width: width - 8, lineHeight: 22,
        });
        area.setContentHeight(t.h + 6);
    }

    /** 模式选择（只有一个模式时不显示），返回占用的高度 */
    private static modeRow(ui: UIManager, parent: Node, x: number, y: number, w: number, h: number): number {
        const sc = ui.scenario;
        if (!sc) return 0;
        const list = scenarioModes(sc);
        if (list.length < 2) return 0;
        const cur = TitleScreen.mode(ui);
        const gap = 8;
        const bw = (w - gap * (list.length - 1)) / list.length;
        list.forEach((m, i) => {
            button(parent, x + i * (bw + gap), y, bw, h, m.label, () => { chosenMode = m.id; ui.showTitle(); },
                { kind: cur && cur.id === m.id ? 'stamp' : 'paper', size: Theme.fs.small });
        });
        return h;
    }

    private static newGame(ui: UIManager): void {
        const m = TitleScreen.mode(ui);
        ui.startNewGame(chosenSeed, m ? m.id : undefined);
    }

    static build(ui: UIManager, parent: Node, W: number, H: number): void {
        const g = paintOf(makeNode('bg', parent, 0, 0, W, H));
        drawRect(g, 0, 0, W, H, Theme.ink, null);
        if (!ui.scenario || ui.loadingScenario) {
            const w = Math.min(W - 48, 480);
            const x = (W - w) / 2;
            text(parent, x, H / 2 - 84, ui.loadingScenario ? '正在调阅档案……' : '请选择剧本重试', {
                size: Theme.fs.h3, color: Theme.paper, width: w, align: 'center',
            });
            TitleScreen.scenarioRow(ui, parent, x, H / 2 - 30, w);
            if (!ui.loadingScenario) button(parent, x, H / 2 + 40, w, 42, '重新加载目录', () => { void ui.boot(); }, { kind: 'quiet' });
            return;
        }
        if (LAYOUT.portrait) {
            TitleScreen.buildPortrait(ui, parent, W, H);
            return;
        }
        if (LAYOUT.compact) {
            TitleScreen.buildCompact(ui, parent, W, H);
            return;
        }
        // 档案夹
        const fw = Math.min(760, W - 80);
        const fx = (W - fw) / 2;
        const sc = ui.scenario;
        const n = makeNode('folder', parent, fx, 0, fw, H);
        const fg = paintOf(n);
        let y = Math.max(30, H * 0.06);
        const startY = y;
        button(n, (fw - 114) / 2, y, 114, 24, languageButton(), () => ui.toggleLanguage(), { kind: 'paper', size: Theme.fs.small });
        y += 30;
        const t = text(n, 0, y, sc ? sc.meta.name : '共和国的黎明', { wrap: false, shrink: true, size: 56, color: Theme.textInk, bold: true, width: fw, align: 'center', lineHeight: 70 });
        y += t.h + 2;
        const st = text(n, 0, y, TitleScreen.subtitle(ui), { size: Theme.fs.h3, color: Theme.textInkDim, width: fw, align: 'center', wrap: false });
        y += st.h + 16;
        const lineY1 = y;
        y += 16;
        y += TitleScreen.scenarioRow(ui, n, 50, y, fw - 100);
        const desc = (ui.scenarioIndex.find(e => e.id === sc?.meta.id)?.description || '') + (TitleScreen.mode(ui)?.goal || '');
        const d = text(n, 50, y, desc, { size: Theme.fs.body, color: Theme.textInk, width: fw - 100, lineHeight: 26 });
        y += d.h + 18;

        const bw = 300;
        const bx = (fw - bw) / 2;
        const auto = ui.saves.meta(TitleScreen.slot(ui, AUTO_SLOT));
        const manual = ui.saves.meta(TitleScreen.slot(ui, MANUAL_SLOT));
        if (auto) {
            button(n, bx, y, bw, 52, '继续执政', () => ui.loadSlot(TitleScreen.slot(ui, AUTO_SLOT)), { kind: 'primary', size: Theme.fs.h3, sub: `自动存档 · ${auto.label} · 第 ${auto.turn} 回合` });
            y += 62;
        }
        const mh = TitleScreen.modeRow(ui, n, bx, y, bw, 34);
        if (mh) y += mh + 8;
        button(n, bx, y, bw, 52, '新的执政', () => TitleScreen.newGame(ui), { kind: auto ? 'normal' : 'primary', size: Theme.fs.h3, sub: `历史随机种子 ${chosenSeed}` });
        y += 62;
        const sw = (bw - 8) / 2;
        button(n, bx, y, sw, 36, '更换种子', () => { chosenSeed = 1 + Math.floor(Math.random() * 999999); ui.showTitle(); }, { kind: 'paper', size: Theme.fs.small });
        button(n, bx + sw + 8, y, sw, 36, manual ? '读取手动存档' : '无手动存档', () => ui.loadSlot(TitleScreen.slot(ui, MANUAL_SLOT)), { kind: 'paper', size: Theme.fs.small, disabled: !manual });
        y += 52;
        const lineY2 = y;
        y += 14;
        const tips = '每个回合为一个月。阅读国情报告，批示公文，推行政策，然后结束本月。\n指标与派系的悬停（触屏为点按）说明会告诉你变化的原因。没有唯一正确的路线。';
        const tp = text(n, 40, y, tips, { size: Theme.fs.small, color: Theme.textInkDim, width: fw - 80, align: 'center', lineHeight: 22 });
        if (y + tp.h + 36 > H) tp.node.active = false;
        else y += tp.h + 14;
        const h = Math.min(H - startY - 10, y - startY + 30);
        drawRect(fg, 0, startY - 30, fw, h + 10, Theme.paper, Theme.paperLine, 1);
        drawRect(fg, 6, startY - 24, fw - 12, h - 2, null, Theme.paperLine, 1);
        drawRect(fg, 40, lineY1, fw - 80, 2, Theme.textInk, null);
        drawRect(fg, 40, lineY2, fw - 80, 1, Theme.textInk, null);
        // 大窗口（外接显示器、全屏）时档案夹上下居中，不要全挤在上方
        const top = startY - 30;
        const shift = Math.round((H - 30 - (h + 10)) / 2) - top;
        if (shift > 0) n.setPosition(fx, -shift, 0);
        text(parent, 0, H - 26,'本作为原创历史政治模拟，人物与事件经过简化与虚构处理。', { size: Theme.fs.tiny, color: Theme.textDim, width: W, align: 'center', wrap: false });
    }

    /** 手机横屏：左栏标题与简介，右栏按钮，整页不超过一屏 */
    static buildCompact(ui: UIManager, parent: Node, W: number, H: number): void {
        const sc = ui.scenario;
        const safeL = LAYOUT.padL, safeW = W - LAYOUT.padL - LAYOUT.padR;
        const fw = Math.min(980, safeW - 24);
        const fx = safeL + (safeW - fw) / 2;
        const fy = LAYOUT.padT + 10;
        const fh = H - fy - 30 - LAYOUT.padB;
        const n = makeNode('folder', parent, fx, fy, fw, fh);
        const fg = paintOf(n);
        drawRect(fg, 0, 0, fw, fh, Theme.paper, Theme.paperLine, 1);
        drawRect(fg, 6, 6, fw - 12, fh - 12, null, Theme.paperLine, 1);

        const pad = 28;
        const rightW = Math.min(300, Math.round(fw * 0.36));
        const leftW = fw - pad * 3 - rightW;
        const rx = pad * 2 + leftW;

        /* 左栏 */
        const left = makeNode('left', n, pad, 0, leftW, fh);
        let y = 0;
        button(left, (leftW - 114) / 2, y, 114, 24, languageButton(), () => ui.toggleLanguage(), { kind: 'paper', size: Theme.fs.small });
        y += 24;
        const t = text(left, 0, y, sc ? sc.meta.name : '共和国的黎明', { wrap: false, shrink: true, size: 40, color: Theme.textInk, bold: true, width: leftW, lineHeight: 50 });
        y += t.h;
        const st = text(left, 0, y, TitleScreen.subtitle(ui), { size: Theme.fs.body, color: Theme.textInkDim, width: leftW, wrap: false, shrink: true });
        y += st.h + 8;
        const lg = paintOf(makeNode('line', left, 0, y, leftW, 2));
        drawRect(lg, 0, 0, leftW, 2, Theme.textInk, null);
        y += 12;
        const summary = makeNode('summary', left, 0, y, leftW, Math.max(0, fh - y - 32));
        TitleScreen.summary(ui, summary, leftW, fh - y - 32);
        left.setPosition(pad, -16, 0);

        const rightScroll = scroll(n, rx, 12, rightW, fh - 24);
        const right = rightScroll.content;
        let ry = TitleScreen.scenarioRow(ui, right, 0, 0, rightW);
        const auto = ui.saves.meta(TitleScreen.slot(ui, AUTO_SLOT));
        const manual = ui.saves.meta(TitleScreen.slot(ui, MANUAL_SLOT));
        if (auto) {
            button(right, 0, ry, rightW, 56, '继续执政', () => ui.loadSlot(TitleScreen.slot(ui, AUTO_SLOT)), { kind: 'primary', size: Theme.fs.h3, sub: `${auto.label} · 第 ${auto.turn} 回合` });
            ry += 64;
        }
        const mh = TitleScreen.modeRow(ui, right, 0, ry, rightW, 36);
        if (mh) ry += mh + 8;
        button(right, 0, ry, rightW, 56, '新的执政', () => TitleScreen.newGame(ui), { kind: auto ? 'normal' : 'primary', size: Theme.fs.h3, sub: `历史随机种子 ${chosenSeed}` });
        ry += 64;
        const sw = (rightW - 8) / 2;
        button(right, 0, ry, sw, 42, '更换种子', () => { chosenSeed = 1 + Math.floor(Math.random() * 999999); ui.showTitle(); }, { kind: 'paper', size: Theme.fs.small });
        button(right, sw + 8, ry, sw, 42, manual ? '读手动存档' : '无手动存档', () => ui.loadSlot(TitleScreen.slot(ui, MANUAL_SLOT)), { kind: 'paper', size: Theme.fs.small, disabled: !manual });
        ry += 42;
        rightScroll.setContentHeight(ry);

        text(parent, 0, H - 24 - LAYOUT.padB, '本作为原创历史政治模拟，人物与事件经过简化与虚构处理。', { size: Theme.fs.tiny, color: Theme.textDim, width: W, align: 'center', wrap: false });
    }

    /** 竖屏：上部标题与简介，下部按钮（拇指可及），整页不超过一屏 */
    static buildPortrait(ui: UIManager, parent: Node, W: number, H: number): void {
        const sc = ui.scenario;
        const top = LAYOUT.padT + 12;
        const bottom = H - LAYOUT.padB - 30;
        const fx = LAYOUT.padL + 12;
        const fw = W - LAYOUT.padL - LAYOUT.padR - 24;
        const fh = bottom - top;
        const n = makeNode('folder', parent, fx, top, fw, fh);
        const fg = paintOf(n);
        drawRect(fg, 0, 0, fw, fh, Theme.paper, Theme.paperLine, 1);
        drawRect(fg, 6, 6, fw - 12, fh - 12, null, Theme.paperLine, 1);
        const pad = fw < 360 ? 16 : 24;
        const iw = fw - pad * 2;

        /* 按钮区（自下而上排） */
        const auto = ui.saves.meta(TitleScreen.slot(ui, AUTO_SLOT));
        const manual = ui.saves.meta(TitleScreen.slot(ui, MANUAL_SLOT));
        const btn = makeNode('buttons', n, pad, 0, iw, 10);
        let by = 0;
        by += TitleScreen.scenarioRow(ui, btn, 0, by, iw);
        if (auto) {
            button(btn, 0, by, iw, 60, '继续执政', () => ui.loadSlot(TitleScreen.slot(ui, AUTO_SLOT)), { kind: 'primary', size: Theme.fs.h3, sub: `${auto.label} · 第 ${auto.turn} 回合` });
            by += 70;
        }
        const mh = TitleScreen.modeRow(ui, btn, 0, by, iw, 42);
        if (mh) by += mh + 10;
        button(btn, 0, by, iw, 60, '新的执政', () => TitleScreen.newGame(ui), { kind: auto ? 'normal' : 'primary', size: Theme.fs.h3, sub: `历史随机种子 ${chosenSeed}` });
        by += 70;
        const sw = (iw - 10) / 2;
        button(btn, 0, by, sw, 44, '更换种子', () => { chosenSeed = 1 + Math.floor(Math.random() * 999999); ui.showTitle(); }, { kind: 'paper', size: Theme.fs.small });
        button(btn, sw + 10, by, sw, 44, manual ? '读手动存档' : '无手动存档', () => ui.loadSlot(TitleScreen.slot(ui, MANUAL_SLOT)), { kind: 'paper', size: Theme.fs.small, disabled: !manual });
        by += 44;
        const btnTop = fh - pad - by;
        btn.setPosition(pad, -btnTop, 0);

        /* 标题与简介：放在按钮上方的空间里，垂直居中 */
        const head = makeNode('head', n, pad, 0, iw, 10);
        let y = 0;
        button(head, (iw - 114) / 2, y, 114, 24, languageButton(), () => ui.toggleLanguage(), { kind: 'paper', size: Theme.fs.small });
        y += 26;
        const t = text(head, 0, y, sc ? sc.meta.name : '共和国的黎明', { wrap: false, shrink: true, size: Math.min(44, Math.floor(iw / 6.4)), color: Theme.textInk, bold: true, width: iw, align: 'center', lineHeight: 56 });
        y += t.h;
        const st = text(head, 0, y, TitleScreen.subtitle(ui), { size: Theme.fs.body, color: Theme.textInkDim, width: iw, align: 'center', wrap: false, shrink: true });
        y += st.h + 10;
        const lg = paintOf(makeNode('line', head, 0, y, iw, 2));
        drawRect(lg, 0, 0, iw, 2, Theme.textInk, null);
        y += 14;
        const available = Math.max(0, btnTop - 30 - y);
        const summary = makeNode('summary', head, 0, y, iw, available);
        TitleScreen.summary(ui, summary, iw, available);
        head.setPosition(pad, -18, 0);

        text(parent, LAYOUT.padL, bottom + 6, '本作为原创历史政治模拟，人物与事件经过简化与虚构处理。', { size: Theme.fs.tiny, color: Theme.textDim, width: W - LAYOUT.padL - LAYOUT.padR, align: 'center', wrap: false, shrink: true, height: 18 });
    }
}
