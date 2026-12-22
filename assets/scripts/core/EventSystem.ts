/**
 * EventSystem：事件的筛选、触发与决策处理。
 *
 * 每回合的事件来源（按优先级）：
 *   1. 因果链：此前决策安排的后续事件（到期且触发条件仍成立）
 *   2. 剧本日程：历史节点事件（仍需满足触发条件，允许架空历史）
 *   3. 危机事件：国家状态满足条件时优先出现
 *   4. 常规事件：在满足条件的候选中按“由国家状态修正后的权重”抽取
 * 事件需满足最早触发时间、冷却时间、可否重复等约束；不满足触发条件的事件永远不会被选中。
 */
import type { GameContext } from './GameContext';
import type { ActionResult, ConditionExplain, EventDef, EventOption, OptionStatus, PendingEvent } from './types';
import { fillTemplate } from './Format';

export interface EligibilityInfo {
    eventId: string;
    eligible: boolean;
    weight: number;
    reasons: string[];
    trigger: ConditionExplain | null;
}

export class EventSystem {
    /** 测试/调试用：记录每次选中事件时触发条件是否成立 */
    audit: { turn: number; eventId: string; origin: string; conditionPassed: boolean }[] = [];

    constructor(private ctx: GameContext) {}

    def(id: string): EventDef {
        const d = this.ctx.scenario.eventMap[id];
        if (!d) throw new Error('未知事件: ' + id);
        return d;
    }

    schedule(eventId: string, delay: number, source: string): void {
        this.def(eventId);
        const s = this.ctx.state;
        s.scheduledEvents.push({ eventId, dueTurn: s.turn + Math.max(1, delay), source });
    }

    effectiveWeight(def: EventDef): number {
        let w = def.weight;
        if (def.weightModifiers) {
            for (const m of def.weightModifiers) {
                if (this.ctx.conditions.evaluate(m.condition)) {
                    if (m.mul !== undefined) w *= m.mul;
                    if (m.add !== undefined) w += m.add;
                }
            }
        }
        return Math.max(0, w);
    }

    eligibility(id: string, ignoreChainOnly = false): EligibilityInfo {
        const s = this.ctx.state;
        const def = this.def(id);
        const reasons: string[] = [];
        const log = s.eventLog[id];
        if (def.chainOnly && !ignoreChainOnly) reasons.push('仅由其他事件或历史日程触发');
        if (s.turn < def.earliestTurn) reasons.push(`最早第 ${def.earliestTurn} 回合`);
        if (def.latestTurn !== undefined && s.turn > def.latestTurn) reasons.push(`最晚第 ${def.latestTurn} 回合`);
        if (log && log.count > 0 && !def.repeatable) reasons.push('不可重复触发，已发生过');
        if (log && log.count > 0 && s.turn - log.lastTurn < def.cooldown) reasons.push(`冷却中（还需 ${def.cooldown - (s.turn - log.lastTurn)} 回合）`);
        if (s.pendingEvents.some(p => p.eventId === id)) reasons.push('本月已在待处理列表中');
        const trig = this.ctx.conditions.explain(def.trigger);
        if (trig && !trig.pass) reasons.push('触发条件不满足');
        const weight = this.effectiveWeight(def);
        if (weight <= 0) reasons.push('权重为 0');
        return { eventId: id, eligible: reasons.length === 0, weight, reasons, trigger: trig };
    }

    private push(id: string, origin: PendingEvent['origin']): void {
        const s = this.ctx.state;
        const def = this.def(id);
        this.audit.push({ turn: s.turn, eventId: id, origin, conditionPassed: this.ctx.conditions.evaluate(def.trigger) });
        s.pendingEvents.push({ uid: s.nextEventUid++, eventId: id, turn: s.turn, origin });
        const log = s.eventLog[id] || (s.eventLog[id] = { count: 0, lastTurn: -999, lastChoice: '' });
        log.count++;
        log.lastTurn = s.turn;
    }

    /** 为当前回合选出事件 */
    selectForTurn(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const max = ctx.scenario.meta.politics.maxEventsPerTurn;
        const turn = s.turn;
        // 1. 因果链
        const keep: typeof s.scheduledEvents = [];
        for (const se of s.scheduledEvents) {
            if (se.dueTurn > turn) { keep.push(se); continue; }
            const def = this.def(se.eventId);
            if (s.pendingEvents.some(p => p.eventId === se.eventId)) continue;
            if (!ctx.conditions.evaluate(def.trigger)) continue;
            if (s.pendingEvents.length >= max) { se.dueTurn = turn + 1; keep.push(se); continue; }
            this.push(se.eventId, 'chain');
        }
        s.scheduledEvents = keep;
        // 2. 剧本日程（历史节点）
        for (const he of ctx.scenario.meta.scheduledEvents) {
            if (he.turn !== turn) continue;
            const info = this.eligibility(he.event, true);
            if (info.eligible && (s.pendingEvents.length < max || he.force)) this.push(he.event, 'scheduled');
        }
        // 3. 危机事件
        if (s.pendingEvents.length < max) {
            const crises = ctx.scenario.events.filter(e => e.priority === 'crisis' && this.eligibility(e.id).eligible);
            if (crises.length > 0) {
                const idx = ctx.rng.weightedIndex(crises.map(e => this.effectiveWeight(e)));
                if (idx >= 0) this.push(crises[idx].id, 'crisis');
            }
        }
        // 4. 常规事件
        let want = 0;
        const n = s.pendingEvents.length;
        if (n === 0) want = 1 + (ctx.rng.chance(0.4) ? 1 : 0);
        else if (n === 1) want = ctx.rng.chance(0.4) ? 1 : 0;
        want = Math.min(want, max - n);
        for (let i = 0; i < want; i++) {
            const pool = ctx.scenario.events.filter(e => e.priority !== 'crisis' && this.eligibility(e.id).eligible);
            if (pool.length === 0) break;
            const idx = ctx.rng.weightedIndex(pool.map(e => this.effectiveWeight(e)));
            if (idx < 0) break;
            this.push(pool[idx].id, 'random');
        }
    }

    /** 调试：强制触发 */
    forceTrigger(id: string): void {
        this.def(id);
        if (this.ctx.state.pendingEvents.some(p => p.eventId === id)) return;
        this.push(id, 'debug');
    }

    optionStatus(def: EventDef, opt: EventOption): OptionStatus {
        const c = this.ctx.state.country;
        const reasons: string[] = [];
        if (opt.conditions && !this.ctx.conditions.evaluate(opt.conditions)) {
            const ex = this.ctx.conditions.explain(opt.conditions);
            reasons.push('条件不满足：' + this.flatten(ex).filter(x => !x.pass).map(x => x.text).join('；'));
        }
        if ((opt.pcCost || 0) > c.politicalCapital) reasons.push(`政治资本不足（需要 ${opt.pcCost}）`);
        if ((opt.fiscalCost || 0) > 0 && (opt.fiscalCost || 0) > c.treasury) reasons.push('国库资金不足');
        return { id: opt.id, available: reasons.length === 0, reasons };
    }

    private flatten(e: ConditionExplain | null): ConditionExplain[] {
        if (!e) return [];
        if (!e.children || e.labeled) return [e];
        const out: ConditionExplain[] = [];
        for (const c of e.children) out.push(...this.flatten(c));
        return out;
    }

    describe(def: EventDef): string {
        return fillTemplate(def.description, this.ctx.news.templateVars());
    }

    resolve(uid: number, optionId: string): ActionResult {
        const ctx = this.ctx;
        const s = ctx.state;
        if (s.phase !== 'playing') return { ok: false, message: '游戏已结束', changes: [] };
        const idx = s.pendingEvents.findIndex(p => p.uid === uid);
        if (idx < 0) return { ok: false, message: '事件不存在或已处理', changes: [] };
        const pe = s.pendingEvents[idx];
        const def = this.def(pe.eventId);
        const opt = def.options.find(o => o.id === optionId);
        if (!opt) return { ok: false, message: '无效选项', changes: [] };
        const st = this.optionStatus(def, opt);
        if (!st.available) return { ok: false, message: st.reasons.join('；'), changes: [] };
        const src = `event:${def.id}:${opt.id}`;
        const fx = ctx.effects;
        s.pendingEvents.splice(idx, 1);
        fx.beginCapture();
        if (opt.pcCost) {
            fx.add('state.politicalCapital', -opt.pcCost, src, def.title);
            s.stats.pcSpent += opt.pcCost;
        }
        if (opt.fiscalCost) fx.add('state.treasury', -opt.fiscalCost, src, def.title);
        fx.applyAll(opt.effects, src, def.title);
        if (opt.followUps) {
            for (const f of opt.followUps) {
                if (f.chance === undefined || ctx.rng.chance(f.chance)) this.schedule(f.event, f.delay, src);
            }
        }
        const log = s.eventLog[def.id] || (s.eventLog[def.id] = { count: 1, lastTurn: s.turn, lastChoice: '' });
        log.lastChoice = opt.id;
        s.turnActions.decisions.push({ turn: s.turn, eventId: def.id, title: def.title, optionId: opt.id, optionText: opt.text });
        if (opt.news) {
            const vars = ctx.news.templateVars();
            s.turnActions.news.push({
                headline: fillTemplate(opt.news.headline, vars),
                body: fillTemplate(opt.news.body, vars),
                section: '要闻',
                priority: opt.news.priority || 70,
            });
        }
        s.stats.eventsResolved++;
        ctx.conditions.invalidate();
        const changes = fx.endCapture();
        return { ok: true, message: opt.text, changes };
    }
}
