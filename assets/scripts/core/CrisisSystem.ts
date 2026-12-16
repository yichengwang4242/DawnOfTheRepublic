/**
 * CrisisSystem：危机预警与提前结束判定。
 * 每条危机规则有“预警条件”和“临界条件”。临界条件连续成立若干回合才会导致游戏提前结束，
 * 期间界面持续显示倒计时与挽救建议，给玩家留出应对时间。
 */
import type { GameContext } from './GameContext';
import type { CrisisWarning } from './types';
import { fillTemplate } from './Format';

export class CrisisSystem {
    constructor(private ctx: GameContext) {}

    /** 回合结算时调用：推进计数器，必要时结束游戏 */
    update(): void {
        const s = this.ctx.state;
        for (const r of this.ctx.scenario.meta.crisisRules) {
            const critical = this.ctx.conditions.evaluate(r.condition);
            const prev = s.crisisCounters[r.id] || 0;
            const next = critical ? prev + 1 : 0;
            s.crisisCounters[r.id] = next;
            if (next >= r.turnsToTrigger && s.phase === 'playing') {
                this.ctx.endings.finish(r.ending, true);
                return;
            }
        }
        this.refreshWarnings();
    }

    /** 仅刷新预警（玩家操作后调用，不推进计数器） */
    refreshWarnings(): void {
        const s = this.ctx.state;
        const out: CrisisWarning[] = [];
        for (const r of this.ctx.scenario.meta.crisisRules) {
            const counter = s.crisisCounters[r.id] || 0;
            const critical = this.ctx.conditions.evaluate(r.condition);
            const warn = this.ctx.conditions.evaluate(r.warnCondition);
            if (!critical && !warn && counter === 0) continue;
            const remaining = Math.max(1, r.turnsToTrigger - counter);
            out.push({
                id: r.id,
                name: r.name,
                level: critical || counter > 0 ? 'critical' : 'warning',
                text: fillTemplate(r.warning, { remaining }),
                advice: r.advice,
                counter,
                turnsToTrigger: r.turnsToTrigger,
            });
        }
        out.sort((a, b) => (a.level === b.level ? b.counter - a.counter : a.level === 'critical' ? -1 : 1));
        s.warnings = out;
    }
}
