/**
 * DebugTools：开发者调试功能（修改指标、跳过回合、强制事件、查看条件与原因、自动模拟）。
 * 自动决策使用独立的随机数流（不影响游戏本身的随机状态之外的任何东西，且同样可复现）。
 */
import type { GameManager } from './GameManager';
import type { Dict } from './types';
import type { EligibilityInfo } from './EventSystem';
import { RandomService } from './RandomService';

export type AutoStrategy = 'first' | 'random' | 'passive';

export class DebugTools {
    private botRng: RandomService;
    private botHolder = { rngState: 12345 };

    constructor(private gm: GameManager) {
        this.botRng = new RandomService(this.botHolder);
    }

    setBotSeed(seed: number): void {
        this.botHolder.rngState = RandomService.seedState(seed);
    }

    setIndicator(key: string, value: number): void {
        this.gm.ctx.effects.set('state.' + key, value, 'debug', '调试面板修改');
        this.refresh();
    }

    addIndicator(key: string, delta: number): void {
        this.gm.ctx.effects.add('state.' + key, delta, 'debug', '调试面板修改');
        this.refresh();
    }

    addFaction(id: string, attr: string, delta: number): void {
        this.gm.ctx.effects.add(`faction.${id}.${attr}`, delta, 'debug', '调试面板修改');
        this.refresh();
    }

    forceEvent(id: string): void {
        this.gm.ctx.events.forceTrigger(id);
        this.refresh();
    }

    private refresh(): void {
        this.gm.ctx.conditions.invalidate();
        this.gm.ctx.crisis.refreshWarnings();
        this.gm.emit('changed');
    }

    eventConditions(): EligibilityInfo[] {
        return this.gm.scenario.events.map(e => this.gm.ctx.events.eligibility(e.id));
    }

    policyEffects(): { totals: Dict<number>; sources: { lever: string; source: string; value: number }[] } {
        return { totals: this.gm.ctx.policies.computeLevers(), sources: this.gm.ctx.policies.leverSources() };
    }

    factionReasons(id: string): { support: { label: string; value: number }[]; target: number; radicalism: { label: string; value: number }[] } {
        const comps = this.gm.ctx.factions.supportComponents(id);
        let t = 0;
        for (const c of comps) t += c.value;
        const rad = this.gm.state.drivers[`faction.${id}.radicalism`];
        return { support: comps, target: t, radicalism: rad ? rad.components : [] };
    }

    /** 按策略处理本月全部事件（并可能推行/撤销政策） */
    autoPlayTurnActions(strategy: AutoStrategy): void {
        const gm = this.gm;
        let guard = 0;
        while (gm.state.pendingEvents.length > 0 && gm.state.phase === 'playing' && guard++ < 10) {
            const pe = gm.state.pendingEvents[0];
            const def = gm.scenario.eventMap[pe.eventId];
            const avail = def.options.filter(o => gm.ctx.events.optionStatus(def, o).available);
            let opt = avail[0];
            if (strategy === 'random' && avail.length > 0) opt = avail[Math.floor(this.botRng.next() * avail.length)];
            if (strategy === 'passive') opt = avail.find(o => !o.pcCost && !o.fiscalCost) || avail[0];
            gm.resolveEvent(pe.uid, opt.id);
        }
        if (strategy === 'random' && gm.state.phase === 'playing') {
            if (this.botRng.chance(0.35)) {
                const cands = gm.scenario.policies.filter(p => gm.ctx.policies.status(p.id).canEnact);
                if (cands.length > 0) gm.enactPolicy(cands[Math.floor(this.botRng.next() * cands.length)].id);
            }
            if (this.botRng.chance(0.1)) {
                const cands = gm.scenario.policies.filter(p => gm.ctx.policies.status(p.id).canRevoke);
                if (cands.length > 0) gm.revokePolicy(cands[Math.floor(this.botRng.next() * cands.length)].id);
            }
        }
    }

    skipTurn(strategy: AutoStrategy = 'first'): void {
        if (this.gm.state.phase !== 'playing') return;
        this.autoPlayTurnActions(strategy);
        if (this.gm.state.phase === 'playing') this.gm.endTurn();
    }

    simulate(turns: number, strategy: AutoStrategy = 'first'): void {
        for (let i = 0; i < turns && this.gm.state.phase === 'playing'; i++) this.skipTurn(strategy);
    }
}
