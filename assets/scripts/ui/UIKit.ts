import { isEnglish, localize } from '../core/Locale';
import { breakLatinLines } from '../core/LineBreak';
/**
 * UIKit：纯代码构建界面所需的基础部件。
 *
 * 坐标约定：所有容器节点的锚点为左上角 (0,1)，子节点用 (x, y) 表示“距父容器左上角向右 x、向下 y”。
 * 文字以 textScale 倍分辨率渲染后再缩小，保证高分屏上清晰。
 */
import {
    Node, UITransform, Label, Color, Layers, ScrollView, Mask, EventTouch, BlockInputEvents, UIOpacity,
    Sprite, SpriteFrame, Texture2D, game, view,
} from 'cc';
import { Theme } from './Theme';

export interface Rect { x: number; y: number; w: number; h: number }

export const UI = {
    /** 文字渲染倍率（由 GameRoot 根据屏幕像素密度设置） */
    textScale: 2,
};

/* ------------------------------------------------------------------ */
/* 节点                                                                */
/* ------------------------------------------------------------------ */

export function makeNode(name: string, parent: Node | null, x = 0, y = 0, w = 0, h = 0): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    const t = n.addComponent(UITransform);
    t.setAnchorPoint(0, 1);
    t.setContentSize(w, h);
    n.setPosition(x, -y, 0);
    if (parent) parent.addChild(n);
    return n;
}

export function setRect(n: Node, x: number, y: number, w: number, h: number): void {
    n.setPosition(x, -y, 0);
    n.getComponent(UITransform)!.setContentSize(w, h);
}

export function sizeOf(n: Node): { w: number; h: number } {
    const t = n.getComponent(UITransform)!;
    return { w: t.width, h: t.height };
}

export function clearChildren(n: Node): void {
    const list = n.children.slice();
    for (const c of list) {
        c.removeFromParent();
        c.destroy();
    }
}

/* ------------------------------------------------------------------ */
/* 绘制                                                                */
/* ------------------------------------------------------------------ */

export interface BoxStyle {
    fill?: Color | null;
    stroke?: Color | null;
    lineWidth?: number;
    /** 档案式双线边框 */
    double?: boolean;
    /** 顶部粗色条（文件夹标签 / 报头） */
    topBar?: Color | null;
}

/* 所有色块与线条都用共享一张 2×2 白色贴图的 Sprite 绘制：
 * 引擎的 Graphics 组件每个都会预分配约 2.3MB 的顶点缓冲，界面中大量使用会让显存暴涨（小游戏端尤甚）；
 * Sprite 共用合批缓冲，且同一贴图可以合批。 */
let whiteFrame: SpriteFrame | null = null;

export function whiteSpriteFrame(): SpriteFrame {
    if (whiteFrame) return whiteFrame;
    const tex = new Texture2D();
    tex.reset({ width: 2, height: 2, format: Texture2D.PixelFormat.RGBA8888 });
    const data = new Uint8Array(16);
    data.fill(255);
    tex.uploadData(data);
    const sf = new SpriteFrame();
    sf.texture = tex;
    sf.packable = false;
    whiteFrame = sf;
    return sf;
}

/** 画布：挂在某节点下的第一个子节点，内含若干色块 / 线段 Sprite，渲染在该节点其他子节点之下 */
export class Paint {
    readonly holder: Node;

    constructor(owner: Node) {
        this.holder = makeNode('paint', owner, 0, 0, 0, 0);
        this.holder.setSiblingIndex(0);
    }

    clear(): void {
        clearChildren(this.holder);
    }

    rect(x: number, y: number, w: number, h: number, color: Color): void {
        if (w <= 0 || h <= 0) return;
        const n = makeNode('r', this.holder, x, y, w, h);
        const sp = n.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = whiteSpriteFrame();
        sp.color = color;
    }

    line(x1: number, y1: number, x2: number, y2: number, color: Color, lw = 1): void {
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy);
        if (len < 0.01) return;
        const n = makeNode('ln', this.holder, x1, y1, len, lw);
        n.getComponent(UITransform)!.setAnchorPoint(0, 0.5);
        n.angle = Math.atan2(-dy, dx) * 180 / Math.PI;
        const sp = n.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = whiteSpriteFrame();
        sp.color = color;
    }
}

/** 为节点创建画布 */
export function paintOf(owner: Node): Paint {
    return new Paint(owner);
}

/** 画一个矩形（y 向下坐标）：填充 + 可选边框 */
export function drawRect(g: Paint, x: number, y: number, w: number, h: number, fill?: Color | null, stroke?: Color | null, lw = 1): void {
    if (fill) g.rect(x, y, w, h, fill);
    if (stroke) {
        g.rect(x, y, w, lw, stroke);
        g.rect(x, y + h - lw, w, lw, stroke);
        g.rect(x, y + lw, lw, h - lw * 2, stroke);
        g.rect(x + w - lw, y + lw, lw, h - lw * 2, stroke);
    }
}

export function drawLine(g: Paint, x1: number, y1: number, x2: number, y2: number, color: Color, lw = 1): void {
    g.line(x1, y1, x2, y2, color, lw);
}

/** 带背景与边框的面板节点 */
export function panel(parent: Node, x: number, y: number, w: number, h: number, style: BoxStyle, name = 'panel'): Node {
    const n = makeNode(name, parent, x, y, w, h);
    const g = paintOf(n);
    paintBox(g, w, h, style);
    return n;
}

export function paintBox(g: Paint, w: number, h: number, style: BoxStyle): void {
    g.clear();
    drawRect(g, 0, 0, w, h, style.fill || null, style.stroke || null, style.lineWidth || 1);
    if (style.double && style.stroke) {
        drawRect(g, 4, 4, w - 8, h - 8, null, style.stroke, 1);
    }
    if (style.topBar) {
        drawRect(g, 0, 0, w, 4, style.topBar, null);
    }
}

/** 单独的分隔线节点 */
export function hline(parent: Node, x: number, y: number, w: number, color: Color = Theme.deskLine, lw = 1): Node {
    const n = makeNode('line', parent, x, y, w, lw);
    const g = paintOf(n);
    drawRect(g, 0, 0, w, lw, color, null);
    return n;
}

/* ------------------------------------------------------------------ */
/* 文字                                                                */
/* ------------------------------------------------------------------ */

export interface TextOpts {
    size?: number;
    color?: Color;
    bold?: boolean;
    italic?: boolean;
    align?: 'left' | 'center' | 'right';
    /** 指定宽度：默认自动换行；wrap=false 时单行并裁切 */
    width?: number;
    wrap?: boolean;
    /** 单行模式下的高度（用于垂直居中） */
    height?: number;
    lineHeight?: number;
    font?: string;
    /** 单行放不下时缩小字号 */
    shrink?: boolean;
}

export interface TextResult { node: Node; label: Label; w: number; h: number }

/* English line breaks. The engine's wrapper treats “ ‘ ( and ’ as words of their own, so a wrapped line can
 * end on an opening quote or split “President’s” at the apostrophe. In English a wrapping label therefore gets
 * its lines broken here, at spaces and dashes only (see LineBreak.ts), and assigned with explicit \n. Lines are
 * measured as the engine measures them and kept a little narrower than the label, so the engine never breaks
 * them again. Chinese text, and a platform without a canvas to measure with, keep the engine's own wrapping. */

let measureCtx: CanvasRenderingContext2D | null | undefined;

/** A 2D context for measuring text: the web page's canvas, or on WeChat the adapter's (or wx's own) canvas. */
function measureContext(): CanvasRenderingContext2D | null {
    if (measureCtx !== undefined) return measureCtx;
    measureCtx = null;
    const g = globalThis as any;
    const makers = [
        () => g.document && typeof g.document.createElement === 'function' ? g.document.createElement('canvas') : null,
        () => g.wx && typeof g.wx.createCanvas === 'function' ? g.wx.createCanvas() : null,
    ];
    for (const make of makers) {
        try {
            const canvas = make();
            const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
            if (ctx && typeof ctx.measureText === 'function' && ctx.measureText('Republic').width > 0) {
                measureCtx = ctx as CanvasRenderingContext2D;
                break;
            }
        } catch (e) { /* try the next one */ }
    }
    return measureCtx;
}

const brokenCache = new Map<string, string>();

/** The string a label displays: localized and, for a wrapping label in English, already broken into lines. */
function displayString(lab: Label, str: string): string {
    const shown = localize(str);
    if (!isEnglish() || !lab.enableWrapText || lab.overflow !== Label.Overflow.RESIZE_HEIGHT || !shown) return shown;
    const width = lab.node.getComponent(UITransform)!.width;
    const ctx = width > 0 ? measureContext() : null;
    if (!ctx) return shown;
    // The engine measures at the screen scale (ttfUtils: view.getScaleX()), with the font capped at 100px
    // (TextProcessing._getStyleFontScale), using the font description from TextProcessing._getFontDesc.
    let scale = view.getScaleX();
    if (scale * lab.fontSize > 100 && lab.fontSize < 100) scale = 100 / lab.fontSize;
    if (!(scale >= 1)) scale = 1;
    const font = (lab.isItalic ? 'italic ' : '') + (lab.isBold ? 'bold ' : '') + (lab.fontSize * scale) + 'px ' + lab.fontFamily;
    // A small margin: a very tall label makes the engine measure at a smaller scale (its canvas is capped at
    // 2048px), where a platform that rounds glyph widths could come out a little wider.
    const limit = width * scale * 0.995 - 1;
    const key = font + '|' + limit + '|' + shown;
    const hit = brokenCache.get(key);
    if (hit !== undefined) return hit;
    ctx.font = font;
    const out = breakLatinLines(shown, limit, t => ctx.measureText(t).width) ?? shown;
    if (brokenCache.size > 2000) brokenCache.clear();
    brokenCache.set(key, out);
    return out;
}

export function text(parent: Node, x: number, y: number, str: string, o: TextOpts = {}): TextResult {
    const s = UI.textScale;
    const size = o.size || Theme.fs.body;
    const lh = o.lineHeight || Math.round(size * 1.45);
    const n = makeNode('text', parent, x, y);
    const tr = n.getComponent(UITransform)!;
    const lab = n.addComponent(Label);
    lab.useSystemFont = true;
    lab.fontFamily = o.font || Theme.serif;
    lab.fontSize = size * s;
    lab.lineHeight = lh * s;
    lab.color = o.color || Theme.textOnDark;
    lab.isBold = !!o.bold;
    lab.isItalic = !!o.italic;
    lab.cacheMode = Label.CacheMode.NONE;
    lab.horizontalAlign = o.align === 'center' ? Label.HorizontalAlign.CENTER : o.align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.LEFT;
    if (o.width !== undefined && o.wrap !== false) {
        lab.verticalAlign = Label.VerticalAlign.TOP;
        lab.enableWrapText = true;
        lab.overflow = Label.Overflow.RESIZE_HEIGHT;
        tr.setContentSize(o.width * s, lh * s);
    } else if (o.width !== undefined) {
        lab.verticalAlign = Label.VerticalAlign.CENTER;
        lab.enableWrapText = false;
        lab.overflow = o.shrink || isEnglish() ? Label.Overflow.SHRINK : Label.Overflow.CLAMP;
        tr.setContentSize(o.width * s, (o.height || lh) * s);
    } else {
        lab.verticalAlign = Label.VerticalAlign.TOP;
        lab.enableWrapText = false;
        lab.overflow = Label.Overflow.NONE;
    }
    lab.string = displayString(lab, str);
    lab.updateRenderData(true);
    n.setScale(1 / s, 1 / s, 1);
    return { node: n, label: lab, w: tr.width / s, h: tr.height / s };
}

/** 估算单行文字宽度（中文按 1 个字号，数字与拉丁字母约 0.55 个字号） */
export function textWidth(str: string, size: number): number {
    let w = 0;
    for (const ch of localize(str)) w += ch.charCodeAt(0) > 0x2e7f ? size : size * 0.55;
    return w;
}

/**
 * 自动换行的文字，按字形在 [top, top + boxH] 内垂直居中。
 * 引擎的顶部对齐把第一行基线固定在 0.87 个字号处，行距全部留在字形下方，
 * 所以不能用文字节点的高度来居中；这里按“行数 × 行距 + 末行字高”计算字形块的实际高度。
 */
export function textCentered(parent: Node, x: number, top: number, w: number, boxH: number, str: string, o: TextOpts = {}): TextResult {
    const size = o.size || Theme.fs.body;
    const lh = o.lineHeight || Math.round(size * 1.45);
    const t = text(parent, x, top, str, Object.assign({}, o, { width: w, wrap: true }));
    const lines = Math.max(1, Math.round(t.h / lh - 0.26));
    const vis = (lines - 1) * lh + size;
    t.node.setPosition(x, -Math.round(top + Math.max(0, (boxH - vis) / 2)), 0);
    return t;
}

/** 改写已有文字（保持缩放约定），返回新高度 */
export function setText(r: TextResult, str: string, color?: Color): number {
    r.label.string = displayString(r.label, str);
    if (color) r.label.color = color;
    r.label.updateRenderData(true);
    const tr = r.node.getComponent(UITransform)!;
    r.w = tr.width / UI.textScale;
    r.h = tr.height / UI.textScale;
    return r.h;
}

/* ------------------------------------------------------------------ */
/* 交互                                                                */
/* ------------------------------------------------------------------ */

export interface ClickHooks {
    onEnter?: () => void;
    onLeave?: () => void;
    onPress?: () => void;
    onRelease?: () => void;
}

/** 桌面端：鼠标移到可点击的节点上时显示手形光标（小游戏和触屏上没有效果） */
let cursorOwner: Node | null = null;
function setPointer(n: Node | null): void {
    cursorOwner = n;
    const c = game.canvas as unknown as { style?: { cursor: string } } | null;
    if (c && c.style) c.style.cursor = n ? 'pointer' : '';
}

/** 让节点可点击：只在按下与抬起都在节点上、且未被滚动取消时触发 */
export function clickable(n: Node, onClick: (e?: EventTouch) => void, hooks: ClickHooks = {}): void {
    let pressed = false;
    n.on(Node.EventType.TOUCH_START, (e: EventTouch) => {
        pressed = true;
        if (hooks.onPress) hooks.onPress();
    });
    n.on(Node.EventType.TOUCH_END, (e: EventTouch) => {
        if (!pressed) return;
        pressed = false;
        if (hooks.onRelease) hooks.onRelease();
        onClick(e);
    });
    n.on(Node.EventType.TOUCH_CANCEL, () => {
        pressed = false;
        if (hooks.onRelease) hooks.onRelease();
    });
    n.on(Node.EventType.MOUSE_ENTER, () => {
        setPointer(n);
        if (hooks.onEnter) hooks.onEnter();
    });
    n.on(Node.EventType.MOUSE_LEAVE, () => {
        if (cursorOwner === n) setPointer(null);
        if (hooks.onLeave) hooks.onLeave();
    });
    // 点击后界面常会重建，节点被销毁时收不到 MOUSE_LEAVE
    n.on(Node.EventType.NODE_DESTROYED, () => { if (cursorOwner === n) setPointer(null); });
}

export type ButtonKind = 'primary' | 'normal' | 'danger' | 'quiet' | 'paper' | 'stamp';

export interface ButtonOpts {
    kind?: ButtonKind;
    disabled?: boolean;
    size?: number;
    align?: 'left' | 'center';
    bold?: boolean;
    sub?: string;
}

export interface ButtonHandle {
    node: Node;
    label: TextResult;
    setDisabled(d: boolean): void;
}

interface ButtonColors { fill: Color; stroke: Color; text: Color; hover: Color; press: Color }

function buttonColors(kind: ButtonKind): ButtonColors {
    switch (kind) {
        case 'primary': return { fill: Theme.green, stroke: Theme.copper, text: Theme.paper, hover: Theme.greenLight, press: Theme.ink };
        case 'danger': return { fill: Theme.red, stroke: Theme.copper, text: Theme.paper, hover: Theme.redLight, press: Theme.ink };
        case 'quiet': return { fill: Theme.desk, stroke: Theme.deskLine, text: Theme.textOnDark, hover: Theme.deskLight, press: Theme.ink };
        case 'paper': return { fill: Theme.paper, stroke: Theme.textInkDim, text: Theme.textInk, hover: Theme.paperDark, press: Theme.paperLine };
        case 'stamp': return { fill: Theme.paper, stroke: Theme.red, text: Theme.red, hover: Theme.paperDark, press: Theme.paperLine };
        default: return { fill: Theme.deskLight, stroke: Theme.copper, text: Theme.textOnDark, hover: Theme.deskLine, press: Theme.ink };
    }
}

/** 方角、平涂、细边框的按钮 */
export function button(parent: Node, x: number, y: number, w: number, h: number, caption: string, onClick: () => void, o: ButtonOpts = {}): ButtonHandle {
    const kind = o.kind || 'normal';
    const col = buttonColors(kind);
    const n = makeNode('btn', parent, x, y, w, h);
    const g = paintOf(n);
    let disabled = !!o.disabled;
    let hover = false;
    let down = false;
    const size = o.size || Theme.fs.body;
    const pad = o.align === 'left' ? 12 : 4;
    const hasSub = !!o.sub;
    const lab = text(n, pad, hasSub ? 4 : 0, caption, {
        size, color: col.text, width: w - pad * 2, wrap: false, height: hasSub ? size * 1.4 : h,
        align: o.align === 'left' ? 'left' : 'center', bold: o.bold !== false, shrink: true,
    });
    let sub: TextResult | null = null;
    if (o.sub) {
        sub = text(n, pad, 4 + size * 1.4, o.sub, { size: Theme.fs.tiny, color: col.text, width: w - pad * 2, wrap: false, height: h - 8 - size * 1.4, align: o.align === 'left' ? 'left' : 'center', shrink: true });
    }
    const paint = () => {
        g.clear();
        const fill = disabled ? Theme.desk : down ? col.press : hover ? col.hover : col.fill;
        const stroke = disabled ? Theme.deskLine : col.stroke;
        drawRect(g, 0, 0, w, h, fill, stroke, kind === 'stamp' ? 2 : 1);
        lab.label.color = disabled ? Theme.textDim : col.text;
        if (sub) sub.label.color = disabled ? Theme.textDim : col.text;
    };
    paint();
    clickable(n, () => { if (!disabled) onClick(); }, {
        onEnter: () => { hover = true; paint(); },
        onLeave: () => { hover = false; down = false; paint(); },
        onPress: () => { down = true; paint(); },
        onRelease: () => { down = false; paint(); },
    });
    return {
        node: n,
        label: lab,
        setDisabled(d: boolean) { disabled = d; paint(); },
    };
}

/** 透明的点击区域（用于整行可点、显示工具提示等） */
export function hotspot(parent: Node, x: number, y: number, w: number, h: number, onClick: () => void, hooks: ClickHooks = {}): Node {
    const n = makeNode('hot', parent, x, y, w, h);
    clickable(n, onClick, hooks);
    return n;
}

/** 阻挡下层输入的遮罩层 */
export function blocker(parent: Node, w: number, h: number, color: Color | null, onClick?: () => void): Node {
    const n = makeNode('blocker', parent, 0, 0, w, h);
    if (color) {
        const g = paintOf(n);
        drawRect(g, 0, 0, w, h, color, null);
    }
    n.addComponent(BlockInputEvents);
    if (onClick) clickable(n, onClick);
    return n;
}

/* ------------------------------------------------------------------ */
/* 滚动区                                                              */
/* ------------------------------------------------------------------ */

export interface ScrollHandle {
    node: Node;
    content: Node;
    view: ScrollView;
    width: number;
    height: number;
    /** 设置内容总高度（完成布局后调用） */
    setContentHeight(h: number): void;
    getOffset(): number;
    setOffset(y: number): void;
    /** 调整可视区高度（用于弹窗按内容收缩） */
    resize(h: number): void;
}

const scrollMemory: { [key: string]: number } = {};

export function scroll(parent: Node, x: number, y: number, w: number, h0: number, memoryKey?: string): ScrollHandle {
    let h = h0;
    const root = makeNode('scroll', parent, x, y, w, h);
    const viewNode = makeNode('view', root, 0, 0, w, h);
    const mask = viewNode.addComponent(Mask);
    mask.type = Mask.Type.SPRITE_STENCIL;
    const msp = viewNode.getComponent(Sprite)!;
    msp.sizeMode = Sprite.SizeMode.CUSTOM;
    msp.spriteFrame = whiteSpriteFrame();
    const content = makeNode('content', viewNode, 0, 0, w, h);
    const sv = root.addComponent(ScrollView);
    sv.content = content;
    sv.horizontal = false;
    sv.vertical = true;
    sv.inertia = true;
    sv.brake = 0.7;
    sv.elastic = true;
    sv.bounceDuration = 0.25;
    sv.cancelInnerEvents = true;
    // 滚动位置指示条
    const ind = makeNode('indicator', root, w - 4, 0, 3, 10);
    const ig = paintOf(ind);
    const op = ind.addComponent(UIOpacity);
    let contentH = h;
    const paintInd = () => {
        ig.clear();
        if (contentH <= h + 1) { op.opacity = 0; return; }
        op.opacity = 200;
        const barH = Math.max(24, h * h / contentH);
        const off = Math.max(0, Math.min(contentH - h, content.position.y));
        const ty = (h - barH) * (off / (contentH - h));
        drawRect(ig, 0, ty, 3, barH, Theme.copper, null);
    };
    root.on(ScrollView.EventType.SCROLLING, () => {
        paintInd();
        if (memoryKey) scrollMemory[memoryKey] = content.position.y;
    });
    const handle: ScrollHandle = {
        node: root, content, view: sv, width: w, height: h,
        setContentHeight(ch: number) {
            contentH = Math.max(h, ch);
            content.getComponent(UITransform)!.setContentSize(w, contentH);
            const remembered = memoryKey ? scrollMemory[memoryKey] || 0 : 0;
            handle.setOffset(remembered);
        },
        getOffset() { return content.position.y; },
        setOffset(yy: number) {
            const clamped = Math.max(0, Math.min(contentH - h, yy));
            content.setPosition(0, clamped, 0);
            if (memoryKey) scrollMemory[memoryKey] = clamped;
            paintInd();
        },
        resize(nh: number) {
            h = nh;
            handle.height = nh;
            root.getComponent(UITransform)!.setContentSize(w, nh);
            viewNode.getComponent(UITransform)!.setContentSize(w, nh);
            contentH = Math.max(nh, contentH);
            content.getComponent(UITransform)!.setContentSize(w, contentH);
            handle.setOffset(content.position.y);
        },
    };
    return handle;
}

export function resetScrollMemory(prefix?: string): void {
    for (const k of Object.keys(scrollMemory)) {
        if (!prefix || k.indexOf(prefix) === 0) delete scrollMemory[k];
    }
}

/* ------------------------------------------------------------------ */
/* 其他小部件                                                          */
/* ------------------------------------------------------------------ */

/** 细长的数值条（仅用于派系支持度等“比例”型数据） */
export function meter(parent: Node, x: number, y: number, w: number, h: number, ratio: number, color: Color, back: Color = Theme.deskLine, marker?: number): Node {
    const n = makeNode('meter', parent, x, y, w, h);
    const g = paintOf(n);
    drawRect(g, 0, 0, w, h, back, null);
    const r = Math.max(0, Math.min(1, ratio));
    drawRect(g, 0, 0, Math.round(w * r), h, color, null);
    if (marker !== undefined) {
        const mx = Math.round(w * Math.max(0, Math.min(1, marker)));
        drawRect(g, mx - 1, -2, 2, h + 4, Theme.ink, null);
    }
    return n;
}

/** 印章式小标签 */
/**
 * 印章式小标签。框高固定为字号 + 8，文字在框内垂直居中（不依赖各平台字体的行高度量）。
 * 返回值的 h 即框高：后续内容请用 y += h + 间距 排在下面，不要写死偏移。
 */
export function stamp(parent: Node, x: number, y: number, str: string, color: Color, size = Theme.fs.tiny): TextResult & { boxW: number } {
    const t = text(parent, x + 5, y, str, { size, color, bold: true });
    const s = UI.textScale;
    const bh = size + 8;
    const boxW = Math.ceil(t.w) + 10;
    t.label.overflow = Label.Overflow.CLAMP;
    t.label.verticalAlign = Label.VerticalAlign.CENTER;
    t.node.getComponent(UITransform)!.setContentSize((Math.ceil(t.w) + 2) * s, bh * s);
    t.label.updateRenderData(true);
    const n = makeNode('stamp', parent, x, y, boxW, bh);
    const g = paintOf(n);
    drawRect(g, 0, 0, boxW, bh, null, color, 1);
    n.setSiblingIndex(t.node.getSiblingIndex());
    return Object.assign(t, { boxW, h: bh });
}

/** 指标变化的颜色：good=true 绿，false 红，null 默认 */
export function goodColor(good: boolean | null, onDark: boolean): Color {
    if (good === null) return onDark ? Theme.textDim : Theme.textInkDim;
    if (onDark) return good ? Theme.goodOnDark : Theme.badOnDark;
    return good ? Theme.good : Theme.bad;
}
