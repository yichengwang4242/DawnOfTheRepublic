/**
 * Modal：通用弹窗框架——半透明遮罩、纸面面板、标题栏、可滚动正文、底部按钮区。
 * 正文高度不足时面板自动收缩，超出屏幕时可滚动。
 */
import { Node, UITransform } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { makeNode, drawRect, text, button, blocker, scroll, clearChildren, resetScrollMemory, paintOf, textWidth } from '../UIKit';

export interface ModalOpts {
    width: number;
    title?: string;
    subtitle?: string;
    closable?: boolean;
    /** 底部按钮区：在 footer 节点中绘制按钮，宽度为面板宽度 */
    footer?: (footer: Node, w: number, close: () => void) => void;
    footerHeight?: number;
    dark?: boolean;
    onClose?: () => void;
    /** 遮罩点击即关闭 */
    dismissOnShade?: boolean;
}

export interface ModalHandle {
    node: Node;
    close(): void;
    /** 重新绘制正文与底部 */
    rebuild(build: (content: Node, w: number) => number, opts?: Partial<ModalOpts>): void;
}

export function openModal(ui: UIManager, name: string, opts: ModalOpts, build: (content: Node, w: number) => number, reopen?: () => void): ModalHandle {
    const W = ui.W, H = ui.H;
    resetScrollMemory('modal-' + name);
    const container = makeNode(name, ui.modalLayer, 0, 0, W, H);
    let closed = false;
    const close = () => {
        if (closed) return;
        closed = true;
        ui.closeModal(container);
        if (opts.onClose) opts.onClose();
    };
    blocker(container, W, H, Theme.shade, opts.dismissOnShade ? close : undefined);
    const panel = makeNode('panel', container, 0, 0, 10, 10);
    const handle: ModalHandle = {
        node: container,
        close,
        rebuild(b: (content: Node, w: number) => number, o?: Partial<ModalOpts>) {
            if (o) Object.assign(opts, o);
            layout(b);
        },
    };
    const layout = (b: (content: Node, w: number) => number) => {
        clearChildren(panel);
        // 手机：边距更小、标题栏与底栏更矮，把纵向空间留给正文；面板避开刘海
        const compact = LAYOUT.compact;
        const margin = compact ? 8 : 12;
        const safeW = W - LAYOUT.padL - LAYOUT.padR;
        // 手机上大弹窗（公文、报纸、结局、调试）占满安全区宽度：行更长、纵向能放下更多内容
        const pw = compact && opts.width >= 600 ? safeW - margin * 2 : Math.min(opts.width, safeW - margin * 2);
        const g = paintOf(panel);
        const headerH = opts.title ? (compact ? 42 : 54) : 0;
        const footerH = opts.footer ? (compact ? 56 : (opts.footerHeight || 64)) : 0;
        // 竖屏：避开顶部状态栏 / 刘海与底部横条
        const safeT = LAYOUT.portrait ? LAYOUT.padT : 0;
        const safeB = LAYOUT.portrait ? LAYOUT.padB : 0;
        const maxBody = H - safeT - safeB - margin * 2 - headerH - footerH;
        if (opts.title) {
            const ty = compact ? 9 : 12;
            // 标题与右侧副标题（日期、期号）挤不下时，省略副标题而不是让两者重叠
            const closeW = opts.closable !== false && !opts.subtitle ? 64 : 0;
            const subW = opts.subtitle ? Math.ceil(textWidth(opts.subtitle, Theme.fs.small)) + 4 : 0;
            const showSub = !!opts.subtitle && textWidth(opts.title, Theme.fs.h2) <= pw - 40 - subW - 16;
            const titleW = pw - 40 - closeW - (showSub ? subW + 16 : 0);
            text(panel, 20, ty, opts.title, { size: Theme.fs.h2, color: opts.dark ? Theme.paper : Theme.textInk, bold: true, width: titleW, wrap: false, shrink: true });
            if (showSub) text(panel, pw - 20 - subW, ty + 4, opts.subtitle!, { size: Theme.fs.small, color: opts.dark ? Theme.textDim : Theme.textInkDim, width: subW, align: 'right', wrap: false });
            if (opts.closable !== false && !opts.subtitle) button(panel, pw - 52, compact ? 5 : 10, 40, compact ? 32 : 34, '✕', close, { kind: opts.dark ? 'quiet' : 'paper', size: Theme.fs.body });
        }
        const sv = scroll(panel, 0, headerH, pw, maxBody, 'modal-' + name);
        const contentH = Math.ceil(b(sv.content, pw));
        const bodyH = Math.min(maxBody, contentH);
        sv.resize(bodyH);
        sv.setContentHeight(contentH);
        const ph = headerH + bodyH + footerH;
        if (opts.footer) {
            const f = makeNode('footer', panel, 0, headerH + bodyH, pw, footerH);
            opts.footer(f, pw, close);
        }
        g.clear();
        drawRect(g, 5, 5, pw, ph, Theme.shadeLight, null);
        drawRect(g, 0, 0, pw, ph, opts.dark ? Theme.desk : Theme.paper, opts.dark ? Theme.copper : Theme.ink, 1);
        drawRect(g, 0, 0, pw, 4, opts.dark ? Theme.copper : Theme.red, null);
        if (opts.title) drawRect(g, 16, headerH - 4, pw - 32, 1, opts.dark ? Theme.deskLine : Theme.textInk, null);
        if (opts.footer) drawRect(g, 16, headerH + bodyH, pw - 32, 1, opts.dark ? Theme.deskLine : Theme.paperLine, null);
        panel.getComponent(UITransform)!.setContentSize(pw, ph);
        panel.setPosition(Math.round(LAYOUT.padL + (safeW - pw) / 2), -Math.round(safeT + (H - safeT - safeB - ph) / 2), 0);
    };
    layout(build);
    // 桌面端按 Esc 等同于点 ✕（不可关闭的弹窗，如新手须知，不响应 Esc）
    ui.pushModal(name, container, reopen, opts.closable !== false ? close : undefined);
    return handle;
}

/** 底部区域里一个高 bh 的按钮的纵向位置：垂直居中（手机上底部区域较矮） */
export function footerY(f: Node, bh: number): number {
    return Math.round((f.getComponent(UITransform)!.height - bh) / 2);
}

/** 底部按钮宽度：桌面用设计宽度，窄屏按面板宽度的比例收窄 */
export function footerBtnW(w: number, ideal: number, ratio: number): number {
    return Math.min(ideal, Math.round(w * ratio));
}

/** 简单确认框（手机上防止误触做出不可撤回的决定） */
export function confirmModal(ui: UIManager, title: string, message: string, okLabel: string, onOk: () => void): void {
    openModal(ui, 'confirm', {
        width: 460,
        title,
        dismissOnShade: true,
        footer: (f, w, close) => {
            const bw = Math.floor((w - 52) / 2);
            const by = footerY(f, 40);
            button(f, 20, by, bw, 40, '再想想', close, { kind: 'paper', size: Theme.fs.body });
            button(f, 32 + bw, by, bw, 40, okLabel, () => { close(); onOk(); }, { kind: 'primary', size: Theme.fs.body });
        },
    }, (c, w) => {
        const t = text(c, 20, 14, message, { size: Theme.fs.body, color: Theme.textInk, width: w - 40, lineHeight: 24 });
        return t.h + 28;
    });
}
