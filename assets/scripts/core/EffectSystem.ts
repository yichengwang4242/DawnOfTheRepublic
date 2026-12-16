/**
 * EffectSystem：所有状态数值修改的唯一入口。
 *
 * - change() 修改国家指标、派系属性或剧情标记，自动夹取范围、拦截 NaN/Infinity，
 *   并把实际变化量连同来源记入本回合账簿 (ledger)，用于工具提示、调试与平衡。
 * - apply() 解释数据驱动的 Effect（修正、看法、延迟、随机、条件、后续事件……）。
 * - tickModifiers()/tickDelayed() 在回合结算时推进持续修正与延迟效果。
 */
import type { Effect, LedgerEntry, ChangeSummary } from './types';
import type { GameContext } from './GameContext';
import { INDICATOR_MAP } from './Indicators';
import { clamp, fmtIndicatorDelta, fmtSigned } from './Format';

export type ChangeOp = 'add' | 'mul' | 'set';

export class EffectSystem {
    private captures: LedgerEntry[][] = [];

    constructor(private ctx: GameContext) {}

    /* ---------------- 统一数值入口 ---------------- */

    change(target: string, op: ChangeOp, value: number, source: string, label: string): number {
        const s = this.ctx.state;
        if (!isFinite(value)) {
            s.stats.nanGuards++;
            return 0;
        }
        const parts = target.split('.');
        let obj: any;
        let key: string;
        let lo = -Infinity;
        let hi = Infinity;
        switch (parts[0]) {
            case 'state': {
                obj = s.country;
                key = parts[1];
                const def = INDICATOR_MAP[key];
                if (!def) throw new Error('未知国家指标: ' + target);
                lo = def.min;
                hi = def.max;
                if (key === 'politicalCapital') hi = this.ctx.scenario.meta.politics.pcCap;
                break;
            }
            case 'faction': {
                obj = s.factions[parts[1]];
                key = parts[2];
                if (!obj || !(key in obj)) throw new Error('未知派系属性: ' + target);
                lo = 0;
                hi = 100;
                break;
            }
            case 'flag':
                obj = s.flags;
                key = parts[1];
                if (!(key in obj)) obj[key] = 0;
                break;
            default:
                throw new Error('无法修改的目标: ' + target);
        }
        const old: number = obj[key];
        let nv = op === 'add' ? old + value : op === 'mul' ? old * value : value;
        if (!isFinite(nv)) {
            s.stats.nanGuards++;
            return 0;
        }
        nv = clamp(nv, lo, hi);
        const delta = nv - old;
        obj[key] = nv;
        if (Math.abs(delta) > 1e-12) {
            this.record(target, delta, source, label);
            if (this.ctx.conditions) this.ctx.conditions.invalidate();
        }
        return delta;
    }

    add(target: string, value: number, source: string, label: string): number {
        return this.change(target, 'add', value, source, label);
    }

    set(target: string, value: number, source: string, label: string): number {
        return this.change(target, 'set', value, source, label);
    }

    private record(target: string, delta: number, source: string, label: string): void {
        const ledger = this.ctx.state.ledger;
        let found = false;
        for (const e of ledger) {
            if (e.target === target && e.source === source && e.label === label) {
                e.delta += delta;
                found = true;
                break;
            }
        }
        if (!found) ledger.push({ target, delta, source, label });
        for (const cap of this.captures) cap.push({ target, delta, source, label });
    }

    /* ---------------- 变化捕获（用于向玩家展示决策结果） ---------------- */

    beginCapture(): void {
        this.captures.push([]);
    }

    endCapture(): ChangeSummary[] {
        const cap = this.captures.pop() || [];
        const agg: { [t: string]: number } = {};
        const order: string[] = [];
        for (const e of cap) {
            if (!(e.target in agg)) { agg[e.target] = 0; order.push(e.target); }
            agg[e.target] += e.delta;
        }
        const out: ChangeSummary[] = [];
        for (const t of order) {
            const d = agg[t];
            if (Math.abs(d) < 1e-6) continue;
            out.push({ target: t, label: this.targetName(t), delta: d, text: this.describeDelta(t, d) });
        }
        return out;
    }

    targetName(target: string): string {
        const p = target.split('.');
        if (p[0] === 'state') return INDICATOR_MAP[p[1]] ? INDICATOR_MAP[p[1]].name : p[1];
        if (p[0] === 'faction') {
            const f = this.ctx.scenario.factionMap[p[1]];
            const attrNames: { [k: string]: string } = { support: '支持度', influence: '影响力', organization: '组织能力', radicalism: '激进程度' };
            return (f ? f.shortName : p[1]) + attrNames[p[2]];
        }
        if (p[0] === 'flag') return '标记 ' + p[1];
        if (p[0] === 'lever') return '杠杆 ' + p.slice(1).join('.');
        return target;
    }

    describeDelta(target: string, d: number): string {
        const p = target.split('.');
        if (p[0] === 'state') return fmtIndicatorDelta(p[1], d);
        return fmtSigned(d, 1);
    }

    /* ---------------- 数据驱动效果 ---------------- */

    applyAll(effects: Effect[] | undefined, source: string, label: string): void {
        if (!effects) return;
        for (const e of effects) this.apply(e, source, label);
    }

    apply(e: Effect, source: string, label: string): void {
        const s = this.ctx.state;
        const type = (e as any).type || 'change';
        switch (type) {
            case 'change': {
                const c = e as any;
                const lbl = c.label || label;
                if (c.set !== undefined) this.change(c.target, 'set', c.set, source, lbl);
                if (c.mul !== undefined) this.change(c.target, 'mul', c.mul, source, lbl);
                if (c.add !== undefined) this.change(c.target, 'add', c.add, source, lbl);
                break;
            }
            case 'modifier': {
                const m = e as any;
                const id = m.id || (source + ':' + m.target);
                const existing = s.modifiers.findIndex(x => x.id === id);
                const entry = { id, target: m.target, add: m.add, remaining: m.duration, label: m.label || label, source };
                if (existing >= 0) s.modifiers[existing] = entry; else s.modifiers.push(entry);
                if (this.ctx.conditions) this.ctx.conditions.invalidate();
                break;
            }
            case 'opinion': {
                const o = e as any;
                const lbl = o.label || label;
                const existing = s.opinions.findIndex(x => x.faction === o.faction && x.source === source && x.label === lbl);
                const entry = { faction: o.faction, value: o.value, remaining: o.duration, label: lbl, source };
                if (existing >= 0) s.opinions[existing] = entry; else s.opinions.push(entry);
                break;
            }
            case 'schedule': {
                const sc = e as any;
                if (sc.chance === undefined || this.ctx.rng.chance(sc.chance)) {
                    this.ctx.events.schedule(sc.event, sc.delay, source);
                }
                break;
            }
            case 'delayed': {
                const d = e as any;
                s.delayed.push({ dueTurn: s.turn + d.delay, effects: d.effects, label: d.label || label, source });
                break;
            }
            case 'chance': {
                const ch = e as any;
                if (this.ctx.rng.chance(ch.chance)) this.applyAll(ch.effects, source, ch.label || label);
                else this.applyAll(ch.otherwise, source, ch.label || label);
                break;
            }
            case 'if': {
                const c = e as any;
                if (this.ctx.conditions.evaluate(c.condition)) this.applyAll(c.effects, source, label);
                else this.applyAll(c.otherwise, source, label);
                break;
            }
            case 'revokePolicy':
                this.ctx.policies.forceRevoke((e as any).policy, source);
                break;
            case 'gameOver':
                this.ctx.endings.finish((e as any).ending, true);
                break;
            case 'news': {
                const n = e as any;
                s.turnActions.news.push({ headline: n.headline, body: n.body || '', section: '要闻', priority: n.priority || 50 });
                break;
            }
            case 'election':
                this.ctx.politics.holdElection((e as any).bias || 0, source);
                break;
            default:
                throw new Error('未知效果类型: ' + type);
        }
    }

    /* ---------------- 回合推进 ---------------- */

    /** 推进持续修正：非杠杆类修正每回合直接生效，然后剩余回合数减一 */
    tickModifiers(): void {
        const s = this.ctx.state;
        for (const m of s.modifiers) {
            if (!m.target.startsWith('lever.')) {
                this.change(m.target, 'add', m.add, 'modifier:' + m.id, m.label);
            }
            m.remaining--;
        }
        s.modifiers = s.modifiers.filter(m => m.remaining > 0);
    }

    tickDelayed(): void {
        const s = this.ctx.state;
        const due = s.delayed.filter(d => d.dueTurn <= s.turn);
        s.delayed = s.delayed.filter(d => d.dueTurn > s.turn);
        for (const d of due) {
            if (d.policyId && !s.policies[d.policyId]) continue;
            this.applyAll(d.effects, d.source, d.label);
        }
    }

    /** 来自持续修正的杠杆合计 */
    modifierLevers(out: { [k: string]: number }): void {
        for (const m of this.ctx.state.modifiers) {
            if (m.target.startsWith('lever.')) {
                const k = m.target.substring(6);
                out[k] = (out[k] || 0) + m.add;
            }
        }
    }
}
