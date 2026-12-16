/**
 * Guide：新手引导。
 *  - 首次进入时先弹出“总理就职须知”（GuideDialog），讲清目标、每月三步与五条红线；
 *  - 之后按情境逐条弹出一次性提示：遮罩压暗全屏，只留出被讲解的界面元素（锚点），旁边是说明卡片；
 *  - 已看过的提示记在本机（与存档无关，换存档不会重复出现），菜单里可以重新开启。
 * 引导只读游戏状态，不改变任何数值。
 */
import { Node } from 'cc';
import type { UIManager } from './UIManager';
import { Theme } from './Theme';
import { LAYOUT, ViewId } from './ViewIds';
import { makeNode, drawRect, text, button, blocker, clearChildren, paintOf, Rect } from './UIKit';
import { CocosStorage } from '../platform/CocosStorage';
import { GuideDialog } from './dialogs/GuideDialog';
import { term } from '../core/ScenarioTerms';

const STORE_KEY = 'dotr.guide.v1';

interface Tip {
    id: string;
    title: string;
    /** 说明文字；随布局变化的写成函数 */
    body: string | (() => string);
    /** 要高亮的锚点（见 anchor()）；没有或不可见时卡片居中 */
    anchor?: string | (() => string);
    when: (ui: UIManager) => boolean;
}

const onView = (v: ViewId) => (ui: UIManager) => ui.view === v;

/** 顺序即优先级：同时满足条件时先出现靠前的 */
const TIPS: Tip[] = [
    {
        id: 'stats', anchor: 'stats', when: onView('office'),
        title: '国家的体征',
        body: '顶栏显示国库、稳定、合法性和政治资本，中间一栏随剧本显示当前重点。箭头是上个月的变化。点按任一数字，就能看到它为什么变化。',
    },
    {
        id: 'docs', anchor: 'office.firstDoc',
        when: ui => ui.view === 'office' && ui.gm!.state.pendingEvents.length > 0,
        title: '批阅公文',
        body: '每个月都有公文等你决定，这是你最主要的工作。点「批阅」读完来龙去脉，再选一个方案。没有完美答案：每个选择都会让一些人满意、另一些人不满。',
    },
    {
        id: 'endMonth', anchor: 'action',
        when: ui => ui.gm!.state.pendingEvents.length === 0 && (ui.view === 'office' || ui.view === 'policy'),
        title: '结束本月',
        body: '本月公文已经批完。你还可以去「政策」推行改革；准备好了就点这里结束本月——下个月可在办公室翻阅报纸，重大消息会自动弹出。',
    },
    {
        id: 'crisis', anchor: () => (LAYOUT.compact ? 'tab.state' : 'side'),
        when: ui => ui.gm!.state.warnings.length > 0 && ui.view !== 'state',
        title: '危机预警',
        body: () => LAYOUT.compact
            ? '国家出现了危机，「国势」标签亮起了角标。危机若持续数月，共和国会提前覆灭。打开看看还剩几个月、该怎么挽救。'
            : '国家出现了危机，右侧栏最上方列出了每条预警。危机若持续数月，共和国会提前覆灭；每条预警都写明了还剩几个月和挽救办法。',
    },
    {
        id: 'policy', anchor: 'stat.politicalCapital', when: onView('policy'),
        title: '政策与政治资本',
        body: '推行政策要花政治资本（顶栏的这个数字），它每月会恢复一些。政策大多要过几个月才见效，每月能推行的改革数也有限；效果不好可以撤销。',
    },
    {
        id: 'state', anchor: 'state.economy', when: onView('state'),
        title: '国势概览',
        body: '这里汇总了全部指标和六个阶层的态度。危机预警排在最上面，每条都附有挽救建议。想看钱从哪来、花到哪去，点「财政收支与经济图表」。',
    },
    {
        id: 'faction', when: onView('faction'),
        title: '六个社会阶层',
        get body() { return term('guide.factions', '工人、农民、资本家、中产、军官和官僚各有诉求。他们的支持度决定议会支持和政变风险；越激进的阶层越可能罢工、暴动或哗变。讨好一方，往往就会得罪另一方。'); },
    },
    {
        id: 'economy', when: onView('economy'),
        title: '钱从哪里来',
        get body() { return term('guide.economy', '收入不够时，政府会先借债，借不到就印钞。印钞能救急，但会推高通胀——通胀失控是这个时代共和国最常见的死法。'); },
    },
    {
        id: 'archive', when: onView('archive'),
        title: '历史档案',
        body: '每个月的决定、各项指标的曲线和每一期报纸都存在这里。局势变坏时，回头看看是哪一步走错了。',
    },
];

export class Guide {
    private seen = new Set<string>();
    private anchors = new Map<string, Node>();
    private layer: Node | null = null;
    private showing: string | null = null;
    private queued = false;
    private store = new CocosStorage();

    constructor(private ui: UIManager) {
        try {
            const raw = this.store.getItem(STORE_KEY);
            if (raw) for (const id of JSON.parse(raw) as string[]) this.seen.add(id);
            // 旧版本只有一个不分剧本的开局说明，那时只有魏玛剧本
            if (this.seen.has('intro')) this.seen.add('intro_weimar1919');
        } catch (e) {
            console.warn('[引导] 记录读取失败', e);
        }
    }

    private save(): void {
        this.store.setItem(STORE_KEY, JSON.stringify(Array.from(this.seen)));
    }

    /** 界面重建（含尺寸变化）时调用：旧的遮罩随层一起销毁 */
    attach(layer: Node): void {
        this.layer = layer;
        this.showing = null;
    }

    /** 界面部件登记自己，供提示高亮。节点销毁后自动失效 */
    anchor(key: string, node: Node): void {
        this.anchors.set(key, node);
    }

    get active(): boolean {
        return this.showing !== null;
    }

    isSeen(id: string): boolean {
        return this.seen.has(id);
    }

    markSeen(id: string): void {
        if (this.seen.has(id)) return;
        this.seen.add(id);
        this.save();
    }

    /** 开局说明按剧本各看一次；操作提示全剧本共用 */
    introId(): string {
        const ui = this.ui;
        const id = ui.gm ? ui.gm.state.scenarioId : ui.scenario ? ui.scenario.meta.id : '';
        return 'intro_' + id;
    }

    /** 跳过全部引导 */
    skipAll(): void {
        this.seen.add(this.introId());
        for (const t of TIPS) this.seen.add(t.id);
        this.save();
        this.hide();
    }

    /** 重新开启全部引导（菜单） */
    reset(): void {
        this.seen.clear();
        this.save();
        this.hide();
        this.queueCheck();
    }

    /** 界面刷新或弹窗关闭后调用；同一帧内合并 */
    queueCheck(): void {
        if (this.queued) return;
        this.queued = true;
        this.ui.scheduleLater(() => {
            this.queued = false;
            this.check();
        }, 0.15);
    }

    private check(): void {
        const ui = this.ui;
        const gm = ui.gm;
        if (this.showing || !this.layer || !this.layer.isValid) return;
        if (ui.isOnTitle || !gm || gm.state.phase !== 'playing') return;
        if (ui.anyModalOpen) return;
        if (!this.seen.has(this.introId())) {
            GuideDialog.open(ui);
            return;
        }
        const tip = TIPS.find(t => !this.seen.has(t.id) && t.when(ui));
        if (tip) this.show(tip);
    }

    private hide(): void {
        this.showing = null;
        if (this.layer && this.layer.isValid) clearChildren(this.layer);
    }

    private show(tip: Tip): void {
        const ui = this.ui;
        const layer = this.layer!;
        const W = ui.W, H = ui.H;
        ui.tooltip.hide();
        clearChildren(layer);
        this.showing = tip.id;

        // 锚点位置（根节点坐标，左上为原点）；不在屏幕内则不高亮
        let hole: Rect | null = null;
        const key = typeof tip.anchor === 'function' ? tip.anchor() : tip.anchor;
        const an = key ? this.anchors.get(key) : undefined;
        if (an && an.isValid && an.activeInHierarchy) {
            const r = ui.tooltip.anchorRect(an);
            const m = 4;
            const x = Math.max(2, r.x - m), y = Math.max(2, r.y - m);
            const hr = { x, y, w: Math.min(W - 2, r.x + r.w + m) - x, h: Math.min(H - 2, r.y + r.h + m) - y };
            if (hr.w > 8 && hr.h > 8 && hr.y < H - 20 && hr.y + hr.h > 20) hole = hr;
        }

        const root = makeNode('guide', layer, 0, 0, W, H);
        // 拦截全部点按：引导期间只能点卡片上的按钮
        blocker(root, W, H, null);
        const g = paintOf(makeNode('shade', root, 0, 0, W, H));
        if (hole) {
            drawRect(g, 0, 0, W, hole.y, Theme.shade, null);
            drawRect(g, 0, hole.y + hole.h, W, H - hole.y - hole.h, Theme.shade, null);
            drawRect(g, 0, hole.y, hole.x, hole.h, Theme.shade, null);
            drawRect(g, hole.x + hole.w, hole.y, W - hole.x - hole.w, hole.h, Theme.shade, null);
            drawRect(g, hole.x - 2, hole.y - 2, hole.w + 4, 2, Theme.copperLight, null);
            drawRect(g, hole.x - 2, hole.y + hole.h, hole.w + 4, 2, Theme.copperLight, null);
            drawRect(g, hole.x - 2, hole.y, 2, hole.h, Theme.copperLight, null);
            drawRect(g, hole.x + hole.w, hole.y, 2, hole.h, Theme.copperLight, null);
        } else {
            drawRect(g, 0, 0, W, H, Theme.shade, null);
        }

        // 说明卡片
        const safeL = LAYOUT.padL, safeR = LAYOUT.padR;
        const safeT = LAYOUT.portrait ? LAYOUT.padT : 0;
        const safeB = LAYOUT.portrait ? LAYOUT.padB : 0;
        const cw = Math.min(LAYOUT.compact ? 420 : 460, W - safeL - safeR - 24);
        const card = makeNode('card', root, 0, 0, cw, 10);
        const cg = paintOf(card);
        const iw = cw - 32;
        let y = 14;
        text(card, 16, y, '提示', { size: Theme.fs.tiny, color: Theme.red, bold: true });
        y += 20;
        const tt = text(card, 16, y, tip.title, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: iw });
        y += tt.h + 6;
        const bt = text(card, 16, y, typeof tip.body === 'function' ? tip.body() : tip.body, { size: Theme.fs.body, color: Theme.textInk, width: iw, lineHeight: 24 });
        y += bt.h + 14;
        const bh = 38;
        button(card, 16, y, 104, bh, '跳过引导', () => this.skipAll(), { kind: 'paper', size: Theme.fs.small });
        button(card, cw - 16 - 120, y, 120, bh, '知道了', () => {
            this.markSeen(tip.id);
            this.hide();
            this.queueCheck();
        }, { kind: 'primary', size: Theme.fs.body });
        y += bh + 14;
        const ch = y;
        drawRect(cg, 4, 4, cw, ch, Theme.shadeLight, null);
        drawRect(cg, 0, 0, cw, ch, Theme.paper, Theme.ink, 1);
        drawRect(cg, 0, 0, cw, 4, Theme.copper, null);

        // 卡片放在高亮区域下方，放不下就放上方，再不行就居中
        let cx = Math.round(safeL + (W - safeL - safeR - cw) / 2);
        let cy: number;
        if (hole) {
            const below = hole.y + hole.h + 12;
            const above = hole.y - 12 - ch;
            if (below + ch <= H - safeB - 8) cy = below;
            else if (above >= safeT + 8) cy = above;
            else cy = Math.round(safeT + (H - safeT - safeB - ch) / 2);
            // 横向尽量靠近高亮区域
            const ideal = hole.x + hole.w / 2 - cw / 2;
            cx = Math.round(Math.max(safeL + 12, Math.min(W - safeR - cw - 12, ideal)));
        } else {
            cy = Math.round(safeT + (H - safeT - safeB - ch) / 2);
        }
        card.setPosition(cx, -cy, 0);
    }
}
