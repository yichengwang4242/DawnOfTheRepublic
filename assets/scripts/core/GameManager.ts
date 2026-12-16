/**
 * GameManager：游戏生命周期管理与对外接口（UI 只通过它读取状态和发出操作）。
 * 不依赖任何引擎 API。
 */
import type { ActionResult, GameState, Scenario, LedgerEntry, DriverInfo, PendingEvent, EventDef } from './types';
import { GameContext } from './GameContext';
import { RandomService } from './RandomService';
import { EffectSystem } from './EffectSystem';
import { ConditionEvaluator } from './ConditionEvaluator';
import { CountryState, createInitialCountry, fillCountryDefaults } from './CountryState';
import { EconomySystem } from './EconomySystem';
import { FactionSystem } from './FactionSystem';
import { PolicySystem } from './PolicySystem';
import { EventSystem } from './EventSystem';
import { PoliticsSystem } from './PoliticsSystem';
import { NewsSystem } from './NewsSystem';
import { HistorySystem } from './HistorySystem';
import { EndingSystem } from './EndingSystem';
import { CrisisSystem } from './CrisisSystem';
import { TurnManager, TurnResult } from './TurnManager';
import { SAVE_VERSION, SaveSystem } from './SaveSystem';
import { INDICATOR_MAP } from './Indicators';
import { DebugTools } from './DebugTools';
import { defaultModeId, findMode } from './Modes';

export type GameEventName = 'changed' | 'turnEnded' | 'gameOver';

export interface IndicatorExplain {
    key: string;
    name: string;
    description: string;
    value: number;
    lastTurn: { label: string; delta: number }[];
    thisTurn: { label: string; delta: number }[];
    driver: DriverInfo | null;
}

/** 推演结果：在状态副本上执行一次月末结算后的数据（不影响真实游戏） */
export interface ForecastResult {
    country: GameState['country'];
    factions: GameState['factions'];
    revenue: { [k: string]: number };
    expenditure: { [k: string]: number };
    financing: { [k: string]: number };
    ended: boolean;
    endingName: string | null;
}

export class GameManager {
    readonly ctx: GameContext;
    readonly turns: TurnManager;
    readonly debug: DebugTools;
    private listeners: { [k: string]: ((arg?: any) => void)[] } = {};

    private constructor(scenario: Scenario, state: GameState) {
        const ctx = new GameContext(scenario, state);
        ctx.effects = new EffectSystem(ctx);
        ctx.conditions = new ConditionEvaluator(ctx);
        ctx.country = new CountryState(ctx);
        ctx.economy = new EconomySystem(ctx);
        ctx.factions = new FactionSystem(ctx);
        ctx.policies = new PolicySystem(ctx);
        ctx.events = new EventSystem(ctx);
        ctx.politics = new PoliticsSystem(ctx);
        ctx.news = new NewsSystem(ctx);
        ctx.history = new HistorySystem(ctx);
        ctx.endings = new EndingSystem(ctx);
        ctx.crisis = new CrisisSystem(ctx);
        this.ctx = ctx;
        this.turns = new TurnManager(ctx);
        this.debug = new DebugTools(this);
    }

    /* ---------------- 生命周期 ---------------- */

    /** 开始新游戏；mode 为剧本 modes 中的 id，不填用剧本的默认模式 */
    static newGame(scenario: Scenario, seed: number, mode?: string): GameManager {
        const factions: GameState['factions'] = {};
        for (const f of scenario.factions) factions[f.id] = { ...f.initial };
        const state: GameState = {
            version: SAVE_VERSION,
            scenarioId: scenario.meta.id,
            mode: findMode(scenario, mode || defaultModeId(scenario)).id,
            seed,
            rngState: RandomService.seedState(seed),
            turn: 1,
            phase: 'playing',
            country: createInitialCountry(scenario),
            factions,
            flags: { ...scenario.meta.initialFlags },
            policies: {},
            policyRecords: {},
            modifiers: [],
            opinions: [],
            delayed: [],
            scheduledEvents: [],
            pendingEvents: [],
            nextEventUid: 1,
            eventLog: {},
            turnActions: { enacted: [], revoked: [], decisions: [], news: [] },
            ledger: [],
            lastLedger: [],
            drivers: {},
            revenueBreakdown: {},
            expenditureBreakdown: {},
            financing: {},
            history: [],
            newspapers: [],
            report: null,
            crisisCounters: {},
            warnings: [],
            ending: null,
            stats: { pcEarned: 0, pcSpent: 0, emergencyDecrees: 0, policiesEnacted: 0, eventsResolved: 0, nanGuards: 0, moneyPrinted: 0, bondsIssued: 0 },
        };
        for (const id of scenario.meta.initialPolicies || []) {
            if (!scenario.policyMap[id]) continue;
            state.policies[id] = { id, enactedTurn: 0, inEffectFrom: 1, viaDecree: false };
            state.policyRecords[id] = { enactedCount: 0, lastEnacted: 0, lastRevoked: -1, turnsInEffect: 0 };
        }
        const gm = new GameManager(scenario, state);
        gm.ctx.economy.calibrate();
        gm.ctx.history.record(0);
        gm.turns.beginTurn();
        return gm;
    }

    static fromState(scenario: Scenario, state: GameState): GameManager {
        if (state.scenarioId !== scenario.meta.id) throw new Error('存档与剧本不匹配');
        fillCountryDefaults(state.country);
        return new GameManager(scenario, state);
    }

    static fromSaveText(scenario: Scenario, text: string): GameManager {
        return GameManager.fromState(scenario, SaveSystem.deserialize(text));
    }

    get state(): GameState { return this.ctx.state; }
    get scenario(): Scenario { return this.ctx.scenario; }
    /** 本局的总回合数（取决于模式） */
    get maxTurns(): number { return this.ctx.maxTurns; }

    serialize(): string { return SaveSystem.serialize(this.ctx.state); }

    /* ---------------- 事件通知 ---------------- */

    on(name: GameEventName, cb: (arg?: any) => void): void {
        (this.listeners[name] || (this.listeners[name] = [])).push(cb);
    }

    off(name: GameEventName, cb: (arg?: any) => void): void {
        const l = this.listeners[name];
        if (l) this.listeners[name] = l.filter(x => x !== cb);
    }

    emit(name: GameEventName, arg?: any): void {
        const l = this.listeners[name];
        if (l) for (const cb of l.slice()) cb(arg);
    }

    /* ---------------- 玩家操作 ---------------- */

    enactPolicy(id: string): ActionResult {
        const r = this.ctx.policies.enact(id);
        if (r.ok) this.afterAction();
        return r;
    }

    revokePolicy(id: string): ActionResult {
        const r = this.ctx.policies.revoke(id);
        if (r.ok) this.afterAction();
        return r;
    }

    resolveEvent(uid: number, optionId: string): ActionResult {
        const r = this.ctx.events.resolve(uid, optionId);
        if (r.ok) {
            if (this.ctx.state.phase === 'ended') {
                this.ctx.history.record(this.ctx.state.turn);
                this.ctx.news.generate();
                this.emit('changed');
                this.emit('gameOver', this.ctx.state.ending);
                return r;
            }
            this.afterAction();
        }
        return r;
    }

    endTurn(): TurnResult {
        const r = this.turns.endTurn();
        if (r.ok) {
            this.emit('changed');
            this.emit('turnEnded', r);
            if (this.ctx.state.phase === 'ended') this.emit('gameOver', this.ctx.state.ending);
        }
        return r;
    }

    private afterAction(): void {
        this.ctx.conditions.invalidate();
        this.ctx.crisis.refreshWarnings();
        this.emit('changed');
    }

    /* ---------------- 查询 ---------------- */

    /**
     * 推演：复制当前状态，可先执行 prepare（例如“假如推行某政策”），再结算一个月。
     * 待批公文不计入推演。返回 null 表示无法推演（游戏已结束或操作失败）。
     */
    forecast(prepare?: (g: GameManager) => boolean): ForecastResult | null {
        if (this.ctx.state.phase !== 'playing') return null;
        const clone = SaveSystem.deserialize(SaveSystem.serialize(this.ctx.state));
        clone.pendingEvents = [];
        const g = new GameManager(this.ctx.scenario, clone);
        if (prepare && !prepare(g)) return null;
        if (g.state.phase !== 'playing') return null;
        const r = g.turns.endTurn();
        if (!r.ok) return null;
        const st = g.state;
        return {
            country: st.country,
            factions: st.factions,
            revenue: st.revenueBreakdown,
            expenditure: st.expenditureBreakdown,
            financing: st.financing,
            ended: st.phase === 'ended',
            endingName: st.ending ? st.ending.name : null,
        };
    }

    pendingEventDefs(): { pending: PendingEvent; def: EventDef }[] {
        return this.ctx.state.pendingEvents.map(p => ({ pending: p, def: this.ctx.scenario.eventMap[p.eventId] }));
    }

    private aggregate(ledger: LedgerEntry[], target: string): { label: string; delta: number }[] {
        const agg: { [k: string]: number } = {};
        for (const e of ledger) {
            if (e.target !== target) continue;
            agg[e.label] = (agg[e.label] || 0) + e.delta;
        }
        return Object.keys(agg)
            .map(k => ({ label: k, delta: agg[k] }))
            .filter(x => Math.abs(x.delta) > 1e-6)
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
    }

    /** 指标的影响因素：上月账簿、本月已发生的变化、结构性目标构成 */
    explainIndicator(target: string): IndicatorExplain {
        const s = this.ctx.state;
        const p = target.split('.');
        let name = target;
        let description = '';
        let value = 0;
        if (p[0] === 'state') {
            const def = INDICATOR_MAP[p[1]];
            name = def ? def.name : p[1];
            description = def ? def.description : '';
            value = s.country[p[1]];
        } else if (p[0] === 'faction') {
            const f = this.ctx.scenario.factionMap[p[1]];
            name = this.ctx.effects.targetName(target);
            description = f ? f.description : '';
            value = (s.factions[p[1]] as any)[p[2]];
        }
        return {
            key: target,
            name,
            description,
            value,
            lastTurn: this.aggregate(s.lastLedger, target),
            thisTurn: this.aggregate(s.ledger, target),
            driver: s.drivers[target] || null,
        };
    }
}
