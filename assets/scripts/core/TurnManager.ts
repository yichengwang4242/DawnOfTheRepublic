/**
 * TurnManager：回合推进与结算顺序。
 *
 * 结束本月时依次执行：
 *   1. 政策持续效果与条件效果        5. 派系支持度/激进程度更新
 *   2. 持续修正                      6. 稳定度、合法性、行政能力、议会、政治资本
 *   3. 到期的延迟效果                7. 危机检查（可能提前结束）
 *   4. 派系行为（罢工等）→ 经济模拟   8. 记录历史 → 生成报纸
 * 然后进入下一个月：选出新事件、生成国情报告。
 */
import type { GameContext } from './GameContext';
import type { Newspaper } from './types';

export interface TurnResult {
    ok: boolean;
    message: string;
    newspaper: Newspaper | null;
    ended: boolean;
}

export class TurnManager {
    constructor(private ctx: GameContext) {}

    canEndTurn(): { ok: boolean; reason: string } {
        const s = this.ctx.state;
        if (s.phase !== 'playing') return { ok: false, reason: '游戏已经结束' };
        if (s.pendingEvents.length > 0) return { ok: false, reason: `还有 ${s.pendingEvents.length} 件公文等待处理` };
        return { ok: true, reason: '' };
    }

    endTurn(): TurnResult {
        const chk = this.canEndTurn();
        if (!chk.ok) return { ok: false, message: chk.reason, newspaper: null, ended: false };
        const ctx = this.ctx;
        const s = ctx.state;

        ctx.policies.tick();
        ctx.effects.tickModifiers();
        ctx.effects.tickDelayed();
        if (s.phase !== 'playing') return this.finishEarly();
        ctx.factions.behaviors();
        ctx.economy.step();
        ctx.factions.update();
        ctx.politics.update();
        ctx.conditions.invalidate();
        ctx.crisis.update();
        ctx.history.record(s.turn);
        const paper = ctx.news.generate();
        if (s.phase !== 'playing') return { ok: true, message: '危机爆发，执政终结', newspaper: paper, ended: true };

        // 进入下一个月
        s.lastLedger = s.ledger;
        s.ledger = [];
        s.turnActions = { enacted: [], revoked: [], decisions: [], news: [] };
        if (s.turn >= ctx.maxTurns) {
            ctx.endings.finish(ctx.endings.evaluate(), false);
            return { ok: true, message: '执政期满', newspaper: paper, ended: true };
        }
        s.turn++;
        ctx.conditions.invalidate();
        this.beginTurn();
        return { ok: true, message: '', newspaper: paper, ended: s.phase !== 'playing' };
    }

    /** 新回合开始：选出事件、刷新预警、生成国情报告 */
    beginTurn(): void {
        const ctx = this.ctx;
        ctx.events.selectForTurn();
        ctx.crisis.refreshWarnings();
        ctx.news.buildReport();
    }

    private finishEarly(): TurnResult {
        const ctx = this.ctx;
        ctx.history.record(ctx.state.turn);
        const paper = ctx.news.generate();
        return { ok: true, message: '执政终结', newspaper: paper, ended: true };
    }
}
