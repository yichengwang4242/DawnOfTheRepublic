/**
 * GameRoot：场景入口组件（挂在 Main 场景的 Canvas 上）。
 *  - 按屏幕选择布局：竖屏（手机主要玩法）、手机横屏、桌面；
 *  - 文字按“每个设计单位对应的物理像素”渲染，与屏幕像素一一对应，保证清晰；
 *  - 创建 UIManager 并加载剧本；屏幕尺寸或方向变化时重新布局。
 * 若场景中忘记挂载本组件，模块末尾的兜底逻辑会在场景启动后自动挂到 Canvas 上。
 */
import { _decorator, Component, view, ResolutionPolicy, screen, director, Director, Canvas, sys, input, Input, EventKeyboard, KeyCode } from 'cc';
import { EDITOR } from 'cc/env';
import { UIManager } from './UIManager';
import { UI } from './UIKit';
import { setLayoutMode } from './ViewIds';
import { setCompactFonts, Theme } from './Theme';

/** 手机布局：每个设计单位对应的 CSS 像素（正文 16 单位 ≈ 14.4px），以及横屏的最小设计宽度 */
const COMPACT_SCALE = 0.9;
const COMPACT_MIN_W = 720;
/** 竖屏平板：设计宽度约 640，字号随屏幕放大但不超过 1.25 倍 */
const PORTRAIT_TABLET_W = 640;
const PORTRAIT_MAX_SCALE = 1.25;
/** 桌面：界面最多放大到 1.5 倍（大显示器、全屏时多出的空间留给内容，而不是把字放得很大） */
const MAX_DESKTOP_SCALE = 1.5;
/** 文字渲染倍率上限（受纹理内存约束） */
const MAX_TEXT_SCALE = 4;

const { ccclass } = _decorator;

@ccclass('GameRoot')
export class GameRoot extends Component {
    static instance: GameRoot | null = null;
    private ui: UIManager | null = null;
    private resizePending = false;

    onLoad(): void {
        if (GameRoot.instance && GameRoot.instance !== this && GameRoot.instance.isValid) {
            this.destroy();
            return;
        }
        GameRoot.instance = this;
        // 测试用：在浏览器里模拟其他平台的字体度量，例如安卓常见的思源宋体，
        // 在控制台执行 localStorage.setItem('dotr.font', '"Hiragino Mincho ProN"') 后刷新。
        try {
            const f = sys.localStorage.getItem('dotr.font');
            if (f) Theme.serif = f + ',' + Theme.serif;
        } catch (e) { /* 读取失败时用默认字体 */ }
    }

    start(): void {
        if (GameRoot.instance !== this) return;
        this.applyResolution();
        const vs = view.getVisibleSize();
        this.ui = new UIManager(this.node, vs.width, vs.height);
        this.ui.boot();
        screen.on('window-resize', this.onResize, this);
        screen.on('orientation-change', this.onResize, this);
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        // 网页版：移除 index.html 中的“正在加载”提示（由 tools/patch-web-boot.cjs 注入；小游戏端没有这个函数）
        const g = globalThis as unknown as { __dotrBooted?: () => void };
        if (typeof g.__dotrBooted === 'function') g.__dotrBooted();
    }

    onDestroy(): void {
        if (GameRoot.instance === this) GameRoot.instance = null;
        screen.off('window-resize', this.onResize, this);
        screen.off('orientation-change', this.onResize, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    private onKeyDown(e: EventKeyboard): void {
        if (e.keyCode === KeyCode.ESCAPE && this.ui) this.ui.handleEscape();
    }

    private onResize(): void {
        if (this.resizePending) return;
        this.resizePending = true;
        this.scheduleOnce(() => {
            this.resizePending = false;
            this.applyResolution();
            const vs = view.getVisibleSize();
            if (this.ui) this.ui.resize(vs.width, vs.height);
        }, 0.15);
    }

    /**
     * 布局与设计尺寸：
     *  - 竖屏（高 > 宽，宽度不到 900 CSS 像素）：单栏竖屏布局。手机每个设计单位 0.9 CSS 像素，
     *    平板按设计宽度约 640 放大；
     *  - 手机横屏（短边 < 540 CSS 像素）：紧凑横屏布局，设计尺寸 = 屏幕 CSS 尺寸 / 0.9；
     *  - 其他（桌面）：1280×720，按比例向两侧或上下扩展；窗口很大时最多放大 1.5 倍，
     *    再大就加大设计尺寸，让内容区变宽变高。
     */
    private applyResolution(): void {
        const ws = screen.windowSize;
        const dpr = screen.devicePixelRatio || 1;
        const cssW = ws.width / dpr;
        const cssH = ws.height / dpr;
        const portrait = cssH > cssW && cssW < 900;
        const phoneLandscape = !portrait && Math.min(cssW, cssH) < 540;
        if (portrait) {
            const s = cssW < 540 ? COMPACT_SCALE : Math.min(PORTRAIT_MAX_SCALE, Math.max(COMPACT_SCALE, cssW / PORTRAIT_TABLET_W));
            view.setDesignResolutionSize(Math.round(cssW / s), Math.round(cssH / s), ResolutionPolicy.FIXED_WIDTH);
        } else if (phoneLandscape) {
            let s = COMPACT_SCALE;
            if (cssW / s < COMPACT_MIN_W) s = cssW / COMPACT_MIN_W;
            view.setDesignResolutionSize(Math.round(cssW / s), Math.round(cssH / s), ResolutionPolicy.FIXED_HEIGHT);
        } else {
            const dh = 720;
            const dw = 1280;
            const aspect = ws.width / Math.max(1, ws.height);
            const fitScale = aspect >= dw / dh ? cssH / dh : cssW / dw;
            if (fitScale > MAX_DESKTOP_SCALE) {
                view.setDesignResolutionSize(Math.round(cssW / MAX_DESKTOP_SCALE), Math.round(cssH / MAX_DESKTOP_SCALE), ResolutionPolicy.FIXED_HEIGHT);
            } else {
                view.setDesignResolutionSize(dw, dh, aspect >= dw / dh ? ResolutionPolicy.FIXED_HEIGHT : ResolutionPolicy.FIXED_WIDTH);
            }
        }
        const vs = view.getVisibleSize();
        const pad = { l: 0, r: 0, t: 0, b: 0 };
        if (portrait || phoneLandscape) {
            // 刘海、状态栏与底部横条：安全区以设计单位给出，原点为可见区域左下角
            try {
                const sa = sys.getSafeAreaRect();
                const vo = view.getVisibleOrigin();
                const clampPad = (v: number, max: number) => (isFinite(v) ? Math.max(0, Math.min(max, v)) : 0);
                pad.l = clampPad(sa.x - vo.x, 70);
                pad.r = clampPad(vo.x + vs.width - (sa.x + sa.width), 70);
                pad.b = clampPad(sa.y - vo.y, portrait ? 50 : 30);
                if (portrait) pad.t = clampPad(vo.y + vs.height - (sa.y + sa.height), 80);
            } catch (e) {
                /* 部分平台没有安全区信息 */
            }
        }
        setLayoutMode(portrait ? 'portrait' : phoneLandscape ? 'landscape' : 'desktop', pad);
        setCompactFonts(portrait || phoneLandscape);
        // 每个设计单位对应的物理像素：文字按这个倍率渲染，纹理像素与屏幕像素一一对应
        const ratio = ws.height / Math.max(1, vs.height);
        UI.textScale = Math.max(1, Math.min(MAX_TEXT_SCALE, Math.round(ratio * 100) / 100));
        // 网页版引擎默认把像素密度限制在 2 倍；构建扩展 sharp-web 会放开到 3 倍。没放开时提示一次
        const realDpr = typeof window !== 'undefined' && window.devicePixelRatio ? window.devicePixelRatio : dpr;
        if (!GameRoot.dprWarned && realDpr > dpr + 0.01 && dpr < 3) {
            GameRoot.dprWarned = true;
            console.warn(`[GameRoot] 引擎按 ${dpr} 倍像素渲染，屏幕为 ${realDpr} 倍，画面会偏模糊。请用构建扩展 sharp-web 或 node tools/patch-web-dpr.cjs 处理构建产物。`);
        }
    }
    private static dprWarned = false;
}

/* 兜底：场景未挂载 GameRoot 时自动挂到第一个 Canvas 上 */
if (!EDITOR) {
    director.on(Director.EVENT_AFTER_SCENE_LAUNCH, () => {
        const scene = director.getScene();
        if (!scene || GameRoot.instance) return;
        if (scene.getComponentInChildren(GameRoot)) return;
        const canvas = scene.getComponentInChildren(Canvas);
        if (canvas) canvas.node.addComponent(GameRoot);
        else console.error('[GameRoot] 场景中没有 Canvas，无法启动界面');
    });
}
