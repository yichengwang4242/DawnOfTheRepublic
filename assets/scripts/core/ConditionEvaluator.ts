/**
 * 条件表达式求值与解释。
 *
 * 变量路径：
 *   state.<指标>              国家状态
 *   derived.<名称>            派生指标（realWage、deficit、annualInflation、coupRisk…）
 *   faction.<id>.<属性>       派系属性（support / influence / organization / radicalism）
 *   flag.<名称>               剧情标记（未设置为 0）
 *   policy.<id>               政策已生效为 1（筹备中为 0）
 *   policy.<id>.active        政策已实施（含筹备中）为 1
 *   policy.<id>.turns         政策已实施回合数
 *   event.<id>.count          事件触发次数
 *   event.<id>.since          距上次触发的回合数（从未触发为 999）
 *   event.<id>.choice         上次所选选项 id（字符串）
 *   lever.<名称>              当前经济杠杆合计
 *   delta.<指标>              上回合该指标的变化量
 *   turn / month / year
 */
import type { Condition, ConditionExplain, CompareCondition } from './types';
import type { GameContext } from './GameContext';
import { INDICATOR_MAP, DERIVED_NAMES, FACTION_ATTRS } from './Indicators';
import type { Derived } from './CountryState';

export class ConditionEvaluator {
    private derivedCache: Derived | null = null;
    private leverCache: { [k: string]: number } | null = null;

    constructor(private ctx: GameContext) {}

    /** 状态变化后需要清空缓存 */
    invalidate(): void {
        this.derivedCache = null;
        this.leverCache = null;
    }

    private derived(): Derived {
        if (!this.derivedCache) this.derivedCache = this.ctx.country.derived();
        return this.derivedCache;
    }

    resolve(path: string): number | string {
        const s = this.ctx.state;
        if (path === 'turn') return s.turn;
        if (path === 'month') return this.ctx.date.month;
        if (path === 'year') return this.ctx.date.year;
        const parts = path.split('.');
        const head = parts[0];
        switch (head) {
            case 'state': {
                const v = s.country[parts[1]];
                return typeof v === 'number' ? v : 0;
            }
            case 'derived': {
                const d = this.derived();
                const v = d[parts[1]];
                return typeof v === 'number' ? v : 0;
            }
            case 'faction': {
                const f = s.factions[parts[1]];
                if (!f) return 0;
                const v = (f as any)[parts[2]];
                return typeof v === 'number' ? v : 0;
            }
            case 'flag':
                return s.flags[parts[1]] || 0;
            case 'policy': {
                const p = s.policies[parts[1]];
                const sub = parts[2];
                if (!sub) return p && s.turn >= p.inEffectFrom ? 1 : 0;
                if (sub === 'active') return p ? 1 : 0;
                if (sub === 'turns') return p ? s.turn - p.enactedTurn : 0;
                return 0;
            }
            case 'event': {
                const e = s.eventLog[parts[1]];
                const sub = parts[2];
                if (sub === 'count') return e ? e.count : 0;
                if (sub === 'since') return e ? s.turn - e.lastTurn : 999;
                if (sub === 'choice') return e ? e.lastChoice : '';
                return 0;
            }
            case 'lever': {
                if (!this.leverCache) this.leverCache = this.ctx.policies.computeLevers();
                return this.leverCache[parts.slice(1).join('.')] || 0;
            }
            case 'delta': {
                const h = s.history;
                if (h.length < 2) return 0;
                const a = h[h.length - 1].values[parts[1]];
                const b = h[h.length - 2].values[parts[1]];
                return typeof a === 'number' && typeof b === 'number' ? a - b : 0;
            }
        }
        return 0;
    }

    evaluate(cond: Condition | undefined | null): boolean {
        if (!cond) return true;
        if ('all' in cond) return cond.all.every(c => this.evaluate(c));
        if ('any' in cond) return cond.any.some(c => this.evaluate(c));
        if ('not' in cond) return !this.evaluate(cond.not);
        return this.compare(cond as CompareCondition);
    }

    private compare(c: CompareCondition): boolean {
        const v = this.resolve(c.var);
        if (c.gt !== undefined && !(Number(v) > c.gt)) return false;
        if (c.gte !== undefined && !(Number(v) >= c.gte)) return false;
        if (c.lt !== undefined && !(Number(v) < c.lt)) return false;
        if (c.lte !== undefined && !(Number(v) <= c.lte)) return false;
        if (c.eq !== undefined && v !== c.eq && !(typeof c.eq === 'number' && Number(v) === c.eq)) return false;
        if (c.ne !== undefined && (v === c.ne || (typeof c.ne === 'number' && Number(v) === c.ne))) return false;
        if (c.in !== undefined && c.in.indexOf(v) < 0 && c.in.indexOf(Number(v)) < 0) return false;
        return true;
    }

    /** 生成可读的条件解释树（调试面板与政策条件提示使用） */
    explain(cond: Condition | undefined | null): ConditionExplain | null {
        if (!cond) return null;
        if ('all' in cond) {
            const ch = cond.all.map(c => this.explain(c)!);
            return { text: cond.label || '同时满足', pass: ch.every(c => c.pass), children: ch, labeled: !!cond.label };
        }
        if ('any' in cond) {
            const ch = cond.any.map(c => this.explain(c)!);
            return { text: cond.label || '满足其一', pass: ch.some(c => c.pass), children: ch, labeled: !!cond.label };
        }
        if ('not' in cond) {
            const inner = this.explain(cond.not)!;
            return { text: cond.label || '不满足以下条件', pass: !inner.pass, children: [inner] };
        }
        const c = cond as CompareCondition;
        const v = this.resolve(c.var);
        // 标记与“所选方案”的取值对玩家没有意义：写了说明就只显示说明
        if (c.label && (/^flag\./.test(c.var) || /^event\..+\.choice$/.test(c.var))) return { text: c.label, pass: this.compare(c) };
        const name = c.label || this.varName(c.var);
        const ops: string[] = [];
        if (c.gt !== undefined) ops.push('> ' + this.fmt(c.gt));
        if (c.gte !== undefined) ops.push('≥ ' + this.fmt(c.gte));
        if (c.lt !== undefined) ops.push('< ' + this.fmt(c.lt));
        if (c.lte !== undefined) ops.push('≤ ' + this.fmt(c.lte));
        if (c.eq !== undefined) ops.push('= ' + c.eq);
        if (c.ne !== undefined) ops.push('≠ ' + c.ne);
        if (c.in !== undefined) ops.push('∈ {' + c.in.join(',') + '}');
        const cur = typeof v === 'number' ? this.fmt(v) : (v === '' ? '无' : String(v));
        return { text: `${name} ${ops.join(' 且 ')}（当前 ${cur}）`, pass: this.compare(c) };
    }

    private fmt(n: number): string {
        if (Math.abs(n) >= 1000) return n.toFixed(0);
        return String(Math.round(n * 100) / 100);
    }

    varName(path: string): string {
        if (path === 'turn') return '回合';
        if (path === 'month') return '月份';
        if (path === 'year') return '年份';
        const p = path.split('.');
        switch (p[0]) {
            case 'state': return INDICATOR_MAP[p[1]] ? INDICATOR_MAP[p[1]].name : p[1];
            case 'derived': return DERIVED_NAMES[p[1]] || p[1];
            case 'faction': {
                const f = this.ctx.scenario.factionMap[p[1]];
                const attr = FACTION_ATTRS.find(a => a.key === p[2]);
                return (f ? f.name : p[1]) + (attr ? attr.name : p[2]);
            }
            case 'flag': return '标记[' + p[1] + ']';
            case 'policy': {
                const pol = this.ctx.scenario.policyMap[p[1]];
                const n = pol ? pol.name : p[1];
                if (p[2] === 'active') return `「${n}」已实施`;
                if (p[2] === 'turns') return `「${n}」实施月数`;
                return `「${n}」生效中`;
            }
            case 'event': {
                const e = this.ctx.scenario.eventMap[p[1]];
                const n = e ? e.title : p[1];
                if (p[2] === 'count') return `「${n}」发生次数`;
                if (p[2] === 'since') return `距「${n}」月数`;
                if (p[2] === 'choice') return `「${n}」所选方案`;
                return n;
            }
            case 'lever': return '杠杆[' + p.slice(1).join('.') + ']';
            case 'delta': return (INDICATOR_MAP[p[1]] ? INDICATOR_MAP[p[1]].name : p[1]) + '月变化';
        }
        return path;
    }
}
