/** 主界面的视图 */
export type ViewId = 'office' | 'state' | 'economy' | 'policy' | 'faction' | 'news' | 'archive';

export interface ViewEntry {
    id: ViewId;
    name: string;
    /** 手机竖条导航上的短名 */
    short: string;
    hint: string;
    /** 只在手机（紧凑）布局中出现：桌面布局里这些内容常驻在右侧栏 */
    compactOnly?: boolean;
    /** 手机布局中不单独占一个标签，而是作为该标签页下的二级页面（页眉有返回按钮） */
    parent?: ViewId;
}

export const VIEW_LIST: ViewEntry[] = [
    { id: 'office', name: '政府办公室', short: '办公', hint: '国情报告与待批公文' },
    { id: 'state', name: '国势概览', short: '国势', hint: '危机、重要指标与派系', compactOnly: true },
    { id: 'economy', name: '国家经济', short: '经济', hint: '财政收支与经济指标', parent: 'state' },
    { id: 'policy', name: '政策制定', short: '政策', hint: '推行或撤销政策' },
    { id: 'faction', name: '社会派系', short: '派系', hint: '各阶层的态度与诉求' },
    { id: 'news', name: '新闻报纸', short: '报纸', hint: '《共和国日报》', parent: 'archive' },
    { id: 'archive', name: '历史档案', short: '档案', hint: '大事记与统计图表' },
];

/**
 * 主框架尺寸（设计分辨率单位），由 GameRoot 按屏幕设置。三种布局：
 *  - 桌面 / 平板横屏：顶栏 + 左侧导航 + 中央 + 右侧栏 + 底栏；
 *  - 手机横屏（compact）：矮顶栏 + 左侧竖条导航（底部为“结束本月”）+ 中央，右侧栏内容并入“国势”页；
 *  - 竖屏（compact + portrait，手机的主要玩法）：两行顶栏 + 中央单栏 + 底部“结束本月”条与标签栏。
 * padL / padR / padT / padB 为刘海、状态栏与底部横条的安全边距。
 * 竖屏时 top 已含 padT；bottom 为“结束本月”条与标签栏的高度，不含 padB。
 */
export type LayoutMode = 'desktop' | 'landscape' | 'portrait';

export const LAYOUT = {
    mode: 'desktop' as LayoutMode,
    compact: false,
    portrait: false,
    top: 56,
    bottom: 60,
    nav: 156,
    side: 276,
    padL: 0,
    padR: 0,
    padT: 0,
    padB: 0,
    /** 竖屏底部：“结束本月”条与标签栏 */
    actionH: 0,
    tabH: 0,
};

export function setLayoutMode(mode: LayoutMode, pad: { l: number; r: number; t: number; b: number }): void {
    LAYOUT.mode = mode;
    LAYOUT.compact = mode !== 'desktop';
    LAYOUT.portrait = mode === 'portrait';
    LAYOUT.padL = Math.round(pad.l);
    LAYOUT.padR = Math.round(pad.r);
    LAYOUT.padT = Math.round(pad.t);
    LAYOUT.padB = Math.round(pad.b);
    if (mode === 'portrait') {
        Object.assign(LAYOUT, { top: LAYOUT.padT + 86, actionH: 52, tabH: 56, nav: 0, side: 0 });
        LAYOUT.bottom = LAYOUT.actionH + LAYOUT.tabH;
    } else if (mode === 'landscape') {
        Object.assign(LAYOUT, { top: 46, bottom: 0, nav: 80, side: 0, actionH: 0, tabH: 0, padT: 0 });
    } else {
        Object.assign(LAYOUT, { top: 56, bottom: 60, nav: 156, side: 276, actionH: 0, tabH: 0, padT: 0 });
    }
}

/** 当前布局下可用的视图 */
export function visibleViews(): ViewEntry[] {
    return VIEW_LIST.filter(v => LAYOUT.compact || !v.compactOnly);
}

/**
 * 导航标签。手机上只保留五个：办公 · 国势 · 政策 · 派系 · 档案；
 * “经济”收进“国势”，“报纸”收进“档案”（以及办公室的报纸卡片）。
 */
export function navViews(): ViewEntry[] {
    return LAYOUT.compact ? VIEW_LIST.filter(v => !v.parent) : visibleViews();
}

/** 当前视图在导航里对应的标签（二级页面高亮其所属标签） */
export function tabOf(id: ViewId): ViewId {
    if (!LAYOUT.compact) return id;
    const e = VIEW_LIST.find(v => v.id === id);
    return e && e.parent ? e.parent : id;
}

/** 手机布局中该视图是否为二级页面（显示返回按钮） */
export function isSubView(id: ViewId): boolean {
    return LAYOUT.compact && tabOf(id) !== id;
}

/** 存档槽位 */
export const AUTO_SLOT = 'auto';
export const MANUAL_SLOT = 'manual';
