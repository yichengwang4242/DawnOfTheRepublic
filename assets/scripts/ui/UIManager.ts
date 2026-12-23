import { hasEnglish, isEnglish, setEnglish, setLocaleScenario, LANGUAGE_KEY } from '../core/Locale';
/**
 * UIManager：界面总调度。
 *  - 持有 GameManager，只调用它的公开接口（读状态 / 发操作），不做任何经济或政治计算；
 *  - 管理主框架（顶栏、左侧导航、中央内容、右侧面板、底栏）与各层弹窗；
 *  - 监听 GameManager 的 changed / turnEnded / gameOver 通知刷新界面，并自动存档。
 */
import { Node, UITransform, tween, UIOpacity } from 'cc';
import { GameManager } from '../core/GameManager';
import { SaveSystem } from '../core/SaveSystem';
import type { ScenarioIndexEntry } from '../core/ScenarioLoader';
import type { Scenario } from '../core/types';
import { CocosStorage } from '../platform/CocosStorage';
import { CocosScenarioSource } from '../platform/CocosScenarioSource';
import { Theme } from './Theme';
import { makeNode, setRect, clearChildren, drawRect, text, resetScrollMemory, Rect, paintOf } from './UIKit';
import { TopBar } from './frame/TopBar';
import { NavBar } from './frame/NavBar';
import { SidePanel } from './frame/SidePanel';
import { BottomBar } from './frame/BottomBar';
import { Tooltip } from './widgets/Tooltip';
import { EventDialog } from './dialogs/EventDialog';
import { NewspaperDialog } from './dialogs/NewspaperDialog';
import { EndingDialog } from './dialogs/EndingDialog';
import { DebugPanel } from './dialogs/DebugPanel';
import { MenuDialog } from './dialogs/MenuDialog';
import { TitleScreen } from './views/TitleScreen';
import { OfficeView } from './views/OfficeView';
import { EconomyView } from './views/EconomyView';
import { PolicyView } from './views/PolicyView';
import { FactionView } from './views/FactionView';
import { NewsView } from './views/NewsView';
import { ArchiveView } from './views/ArchiveView';
import { StatusView } from './views/StatusView';
import { VIEW_LIST, LAYOUT, ViewId, AUTO_SLOT, MANUAL_SLOT, visibleViews, isSubView, tabOf } from './ViewIds';
import { Guide } from './Guide';

const LAST_SCENARIO_KEY = 'dawn_republic_last_scenario';

export { VIEW_LIST, LAYOUT, AUTO_SLOT, MANUAL_SLOT };
export type { ViewId };

const VIEW_BUILDERS: { [k in ViewId]: (ui: UIManager, parent: Node, w: number, h: number) => void } = {
    office: OfficeView.build,
    state: StatusView.build,
    economy: EconomyView.build,
    policy: PolicyView.build,
    faction: FactionView.build,
    news: NewsView.build,
    archive: ArchiveView.build,
};



export class UIManager {
    readonly root: Node;
    W = 1280;
    H = 720;

    private layerMain!: Node;
    private layerModal!: Node;
    private layerGuide!: Node;
    private layerTip!: Node;
    private layerToast!: Node;

    gm: GameManager | null = null;
    private _scenario: Scenario | null = null;
    get scenario(): Scenario | null { return this._scenario; }
    set scenario(s: Scenario | null) { this._scenario = s; setLocaleScenario(s ? s.meta.id : ''); }
    scenarioIndex: ScenarioIndexEntry[] = [];
    readonly saves = new SaveSystem(new CocosStorage());

    view: ViewId = 'office';
    /** 各视图的选中状态（切换视图时保留） */
    policyAudience = '';
    expandedPolicy = '';
    selection: { policy: string | null; policyDetail: boolean; newsTurn: number | null; archiveTab: string; chartKey: string; factionId: string | null; debugTab: string; fullReport: boolean } = {
        policy: null, policyDetail: false, newsTurn: null, archiveTab: 'timeline', chartKey: 'inflation', factionId: null, debugTab: 'indicators', fullReport: false,
    };
    /** 手机上二级页面（经济、报纸）的返回目标 */
    private backTo: ViewId | null = null;

    private topBar = new TopBar(this);
    private nav = new NavBar(this);
    private side = new SidePanel(this);
    private bottom = new BottomBar(this);
    private center: Node | null = null;
    readonly tooltip = new Tooltip(this);
    readonly guide = new Guide(this);
    private onTitle = true;
    private scenarioRequest = 0;
    loadingScenario = false;
    private switchingLanguage = false;
    private modalStack: { name: string; node: Node; rebuild?: () => void; esc?: () => void }[] = [];
    private refreshQueued = false;

    constructor(canvas: Node, W: number, H: number) {
        this.root = makeNode('UIRoot', canvas);
        this.layout(W, H);
    }

    /* ---------------- 启动与尺寸 ---------------- */

    private layout(W: number, H: number): void {
        this.W = W;
        this.H = H;
        this.root.setPosition(-W / 2, H / 2, 0);
        this.root.getComponent(UITransform)!.setContentSize(W, H);
        clearChildren(this.root);
        const bg = makeNode('bg', this.root, 0, 0, W, H);
        drawRect(paintOf(bg), 0, 0, W, H, Theme.desk, null);
        this.layerMain = makeNode('main', this.root, 0, 0, W, H);
        this.layerModal = makeNode('modal', this.root, 0, 0, W, H);
        this.layerGuide = makeNode('guide', this.root, 0, 0, W, H);
        this.layerTip = makeNode('tooltip', this.root, 0, 0, W, H);
        this.layerToast = makeNode('toast', this.root, 0, 0, W, H);
        this.tooltip.attach(this.layerTip);
        this.guide.attach(this.layerGuide);
    }

    resize(W: number, H: number): void {
        if (Math.abs(W - this.W) < 1 && Math.abs(H - this.H) < 1) return;
        const modals = this.modalStack.map(m => m.rebuild).filter(Boolean) as (() => void)[];
        this.modalStack = [];
        this.layout(W, H);
        if (this.onTitle || !this.gm) this.showTitle();
        else this.buildFrame();
        for (const r of modals) r();
    }

    async toggleLanguage(): Promise<void> {
        if (this.switchingLanguage) return;
        if (!isEnglish()) {
            // 当前剧本的英文第一次用到时才下载；下载途中可能换了剧本，所以要重新核对
            // 此时界面还是中文，但点按钮的人要看英文，所以这两条提示直接写英文
            this.switchingLanguage = true;
            this.scheduleLater(() => { if (this.switchingLanguage) this.toast('Loading the English text…'); }, 0.4);
            try {
                while (this.scenario && !hasEnglish(this.scenario.meta.id)) await CocosScenarioSource.loadEnglish(this.scenario.meta.id);
            } catch (e) {
                console.error(e);
                this.toast('The English text could not be loaded. Please try again.', true);
                return;
            } finally {
                this.switchingLanguage = false;
            }
        }
        clearChildren(this.layerToast);
        setEnglish(!isEnglish());
        new CocosStorage().setItem(LANGUAGE_KEY, isEnglish() ? 'en' : 'zh');
        if (this.onTitle || !this.gm) this.showTitle();
        else this.buildFrame();
    }

    async boot(): Promise<void> {
        setEnglish(new CocosStorage().getItem(LANGUAGE_KEY) === 'en');
        this.saves.migrateLegacy(AUTO_SLOT);
        this.saves.migrateLegacy(MANUAL_SLOT);
        text(this.layerMain, 0, this.H / 2 - 12, '正在调阅档案……', { size: Theme.fs.h3, color: Theme.textDim, width: this.W, align: 'center', wrap: false });
        try {
            this.scenarioIndex = await CocosScenarioSource.index();
            // 默认打开上次选的剧本
            const last = new CocosStorage().getItem(LAST_SCENARIO_KEY);
            const id = last && this.scenarioIndex.some(e => e.id === last) ? last
                : this.scenarioIndex.length > 0 ? this.scenarioIndex[0].id : 'weimar1919';
            if (!this.scenarioIndex.length) throw new Error('剧本目录为空');
            await this.selectScenario(id);
        } catch (e: any) {
            console.error(e);
            this.showTitle();
            this.toast('剧本目录加载失败，请重试。', true);
        }
    }

    /* ---------------- 标题 / 开局 / 读档 ---------------- */

    showTitle(): void {
        this.onTitle = true;
        this.closeAllModals();
        this.tooltip.hide();
        clearChildren(this.layerMain);
        TitleScreen.build(this, this.layerMain, this.W, this.H);
    }

    /** 开始新游戏；mode 为剧本中的模式 id（短局 / 完整），不填用剧本默认 */
    startNewGame(seed: number, mode?: string): void {
        if (!this.scenario || this.loadingScenario) return;
        this.bindGame(GameManager.newGame(this.scenario, seed, mode));
        this.view = 'office';
        resetScrollMemory();
        this.autosave();
        this.buildFrame();
    }

    get isOnTitle(): boolean { return this.onTitle; }

    get anyModalOpen(): boolean { return this.modalStack.length > 0; }

    /** 切换剧本（标题界面选择） */
    async selectScenario(id: string): Promise<void> {
        if (!this.onTitle || !this.scenarioIndex.some(e => e.id === id)) return;
        const request = ++this.scenarioRequest;
        this.loadingScenario = true;
        this.showTitle();
        try {
            const scenario = this.scenario?.meta.id === id ? this.scenario : await CocosScenarioSource.load(id);
            if (request !== this.scenarioRequest || !this.onTitle) return;
            this.scenario = scenario;
            new CocosStorage().setItem(LAST_SCENARIO_KEY, id);
        } catch (e) {
            console.error(e);
            if (request === this.scenarioRequest) this.toast('剧本加载失败，请重新点选。', true);
        } finally {
            if (request === this.scenarioRequest) {
                this.loadingScenario = false;
                if (this.onTitle) this.showTitle();
            }
        }
    }

    /** 读取存档；若存档属于其他剧本，先加载该剧本 */
    async loadSlot(slot: string): Promise<boolean> {
        if (this.loadingScenario) return false;
        let st;
        try { st = this.saves.load(slot); }
        catch { this.toast('存档损坏或版本不兼容', true); return false; }
        if (!st) {
            this.toast('没有找到存档', true);
            return false;
        }
        try {
            if (!this.scenario || this.scenario.meta.id !== st.scenarioId) {
                this.scenario = await CocosScenarioSource.load(st.scenarioId);
            }
            this.bindGame(GameManager.fromState(this.scenario, st));
        } catch (e) {
            console.error(e);
            this.toast('存档无法读取：' + (e as Error).message, true);
            return false;
        }
        this.view = 'office';
        resetScrollMemory();
        this.buildFrame();
        if (this.gm!.state.phase === 'ended') this.openEnding();
        return true;
    }

    private bindGame(gm: GameManager): void {
        this.gm = gm;
        this.selection.policy = null;
        this.selection.policyDetail = false;
        this.selection.newsTurn = null;
        this.selection.archiveTab = 'timeline';
        this.selection.chartKey = 'inflation';
        this.backTo = null;
        this.policyAudience = '';
        this.expandedPolicy = '';
        this.selection.fullReport = false;
        this.selection.factionId = null;
        gm.on('changed', () => this.queueRefresh());
        gm.on('gameOver', () => {
            this.autosave();
            this.scheduleLater(() => this.openEnding(), 0.05);
        });
    }

    autosave(): void {
        if (!this.gm) return;
        const s = this.gm.state;
        const d = this.gm.ctx.date;
        const ok = this.saves.save(SaveSystem.slotFor(AUTO_SLOT, s.scenarioId), s, `${this.gm.ctx.mode.name} · ${d.year}年${d.month}月`);
        if (!ok) this.toast("自动保存失败，请检查本机存储空间", true);
    }

    /* ---------------- 主框架 ---------------- */

    buildFrame(): void {
        this.onTitle = false;
        this.closeAllModals();
        this.tooltip.hide();
        clearChildren(this.layerMain);
        const { top, bottom, nav, side, padL, padR, padB } = LAYOUT;
        const W = this.W, H = this.H;
        // 布局切换后（例如旋转到桌面尺寸）当前视图可能不可用
        if (!visibleViews().some(v => v.id === this.view)) this.view = 'office';
        this.topBar.build(makeNode('topbar', this.layerMain, 0, 0, W, top), W, top);
        if (LAYOUT.portrait) {
            // 竖屏：底部为“结束本月”条与标签栏，底色延伸到底部横条下方
            this.nav.build(makeNode('nav', this.layerMain, 0, H - bottom - padB, W, bottom + padB), W, bottom + padB);
            this.side.detach();
            this.bottom.detach();
        } else if (LAYOUT.compact) {
            // 手机：顶栏 + 左侧竖条（含“结束本月”）+ 中央；竖条背景延伸到刘海一侧
            this.nav.build(makeNode('nav', this.layerMain, 0, top, padL + nav, H - top), padL + nav, H - top);
            this.side.detach();
            this.bottom.detach();
        } else {
            this.nav.build(makeNode('nav', this.layerMain, 0, top, nav, H - top - bottom), nav, H - top - bottom);
            const sideNode = makeNode('side', this.layerMain, W - side, top, side, H - top - bottom);
            this.side.build(sideNode, side, H - top - bottom);
            this.guide.anchor('side', sideNode);
            this.bottom.build(makeNode('bottom', this.layerMain, 0, H - bottom, W, bottom), W, bottom);
        }
        this.center = makeNode('center', this.layerMain, padL + nav, top, W - padL - padR - nav - side, H - top - bottom - padB);
        this.renderCenter();
    }

    get centerRect(): Rect {
        const { top, bottom, nav, side, padL, padR, padB } = LAYOUT;
        return { x: padL + nav, y: top, w: this.W - padL - padR - nav - side, h: this.H - top - bottom - padB };
    }

    renderCenter(): void {
        if (!this.center || !this.gm) return;
        clearChildren(this.center);
        const r = this.centerRect;
        setRect(this.center, r.x, r.y, r.w, r.h);
        VIEW_BUILDERS[this.view](this, this.center, r.w, r.h);
        this.guide.queueCheck();
    }

    openView(id: ViewId): void {
        this.tooltip.hide();
        // 竖屏政策页分“列表 / 详情”两级：再次点按“政策”标签回到列表
        if (id === 'policy' && this.view === 'policy') this.selection.policyDetail = false;
        // 手机上的二级页面：记住从哪里来，页眉的返回按钮回到那里
        if (isSubView(id) && this.view !== id) this.backTo = this.view;
        this.view = id;
        this.nav.update();
        this.renderCenter();
    }

    /** 二级页面返回 */
    goBack(): void {
        const target = this.backTo && this.backTo !== this.view ? this.backTo : tabOf(this.view);
        this.backTo = null;
        this.openView(target);
    }

    /** 合并同一帧内的多次刷新 */
    queueRefresh(): void {
        if (this.refreshQueued) return;
        this.refreshQueued = true;
        this.scheduleLater(() => {
            this.refreshQueued = false;
            this.refresh();
        }, 0);
    }

    refresh(): void {
        if (this.onTitle || !this.gm) return;
        // 界面重建会销毁工具提示的锚点节点，收不到离开事件，需主动关闭
        this.tooltip.hide();
        this.topBar.update();
        this.nav.update();
        this.side.update();
        this.bottom.update();
        this.renderCenter();
    }

    /* ---------------- 回合 ---------------- */

    endTurn(): void {
        const gm = this.gm;
        if (!gm || gm.state.phase !== 'playing') return;
        if (gm.state.pendingEvents.length > 0) {
            // 竖屏的按钮本身写着“批阅公文”，不再弹出提示（提示会盖住公文底部的按钮）
            if (!LAYOUT.portrait) this.toast(`尚有 ${gm.state.pendingEvents.length} 份公文待批示`);
            this.openEvent(gm.state.pendingEvents[0].uid);
            return;
        }
        const r = gm.endTurn();
        if (!r.ok) {
            this.toast(r.message, true);
            return;
        }
        this.autosave();
        resetScrollMemory('office');
        this.view = 'office';
        this.selection.newsTurn = null;
        if (gm.state.phase === 'playing') {
            const paper = gm.state.newspapers[gm.state.newspapers.length - 1];
            // 普通月份只在办公室显示头条，重大消息才弹出号外。
            if (paper && (paper.headline.priority >= 95 || gm.state.warnings.some(w =>
                w.level === 'critical' && w.counter === 1))) this.openNewspaper(paper.turn);
        }
    }

    /* ---------------- 弹窗 ---------------- */

    get modalLayer(): Node { return this.layerModal; }

    pushModal(name: string, node: Node, rebuild?: () => void, esc?: () => void): void {
        this.tooltip.hide();
        this.modalStack.push({ name, node, rebuild, esc });
    }

    /** 桌面端 Esc：关闭最上层可关闭的弹窗；没有弹窗时在游戏中打开菜单 */
    handleEscape(): void {
        this.tooltip.hide();
        const top = this.modalStack[this.modalStack.length - 1];
        if (top) {
            if (top.esc) top.esc();
            return;
        }
        if (!this.onTitle && this.gm) this.openMenu();
    }

    closeModal(node: Node): void {
        const i = this.modalStack.findIndex(m => m.node === node);
        if (i >= 0) this.modalStack.splice(i, 1);
        if (node.isValid) {
            node.removeFromParent();
            node.destroy();
        }
        this.tooltip.hide();
        this.guide.queueCheck();
    }

    closeModalByName(name: string): void {
        for (const m of this.modalStack.slice()) if (m.name === name) this.closeModal(m.node);
    }

    hasModal(name: string): boolean {
        return this.modalStack.some(m => m.name === name);
    }

    closeAllModals(): void {
        for (const m of this.modalStack.slice()) this.closeModal(m.node);
        clearChildren(this.layerModal);
        this.modalStack = [];
    }

    openEvent(uid?: number): void {
        if (!this.gm) return;
        const pe = uid !== undefined ? this.gm.state.pendingEvents.find(p => p.uid === uid) : this.gm.state.pendingEvents[0];
        if (!pe) return;
        this.closeModalByName('event');
        EventDialog.open(this, pe.uid);
    }

    openNewspaper(turn: number): void {
        this.closeModalByName('paper');
        NewspaperDialog.open(this, turn);
    }

    openEnding(): void {
        if (!this.gm || !this.gm.state.ending) return;
        this.closeAllModals();
        EndingDialog.open(this);
    }

    openDebug(): void {
        this.closeModalByName('debug');
        DebugPanel.open(this);
    }

    openMenu(): void {
        this.closeModalByName('menu');
        MenuDialog.open(this);
    }

    /* ---------------- 提示 ---------------- */

    toast(msg: string, isError = false): void {
        const layer = this.layerToast;
        clearChildren(layer);
        const maxW = Math.min(620, this.W - (LAYOUT.portrait ? 24 : 80));
        const holder = makeNode('toast', layer, 0, 0, maxW, 10);
        const t = text(holder, 16, 10, msg, { size: Theme.fs.body, color: Theme.paper, width: maxW - 32 });
        const h = t.h + 20;
        const g = paintOf(holder);
        drawRect(g, 0, 0, maxW, h, isError ? Theme.red : Theme.ink, Theme.copper, 1);
        holder.getComponent(UITransform)!.setContentSize(maxW, h);
        holder.setPosition((this.W - maxW) / 2, -(this.H - LAYOUT.bottom - LAYOUT.padB - h - 14), 0);
        const op = holder.addComponent(UIOpacity);
        op.opacity = 255;
        tween(op).delay(Math.min(5, 1.8 + msg.length * 0.04)).to(0.4, { opacity: 0 }).call(() => {
            if (holder.isValid) holder.destroy();
        }).start();
    }

    /** 延迟执行（借助 tween，避免依赖组件的 scheduleOnce） */
    scheduleLater(fn: () => void, seconds: number): void {
        const dummy = { t: 0 };
        tween(dummy).delay(seconds).call(fn).start();
    }
}
