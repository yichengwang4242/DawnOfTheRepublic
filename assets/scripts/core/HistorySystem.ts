/**
 * HistorySystem：逐月记录国家指标、派系支持度、决策与政策变动，供历史档案、图表与结局总结使用。
 */
import type { GameContext } from './GameContext';
import type { Newspaper, TurnSnapshot } from './types';

export class HistorySystem {
    constructor(private ctx: GameContext) {}

    /** 记录当前状态。turn=0 表示开局时的初始状态 */
    record(turn: number): TurnSnapshot {
        const ctx = this.ctx;
        const s = ctx.state;
        const date = turn === 0 ? ctx.dateOf(1) : ctx.dateOf(turn);
        const factions: { [k: string]: number } = {};
        for (const f of ctx.scenario.factions) factions[f.id] = s.factions[f.id].support;
        const snap: TurnSnapshot = {
            turn,
            year: date.year,
            month: date.month,
            values: ctx.country.snapshotValues(),
            factions,
            decisions: turn === 0 ? [] : s.turnActions.decisions.slice(),
            enacted: turn === 0 ? [] : s.turnActions.enacted.slice(),
            revoked: turn === 0 ? [] : s.turnActions.revoked.slice(),
        };
        s.history.push(snap);
        return snap;
    }

    /** 某指标的时间序列（含开局值） */
    series(key: string): number[] {
        return this.ctx.state.history.map(h => (h.values[key] !== undefined ? h.values[key] : NaN));
    }

    factionSeries(id: string): number[] {
        return this.ctx.state.history.map(h => h.factions[id]);
    }

    newspaper(turn: number): Newspaper | null {
        return this.ctx.state.newspapers.find(n => n.turn === turn) || null;
    }

    allDecisions(): TurnSnapshot['decisions'] {
        const out: TurnSnapshot['decisions'] = [];
        for (const h of this.ctx.state.history) out.push(...h.decisions);
        return out;
    }
}
