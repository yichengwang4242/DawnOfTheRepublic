/**
 * 游戏上下文：持有剧本数据、可变状态、随机数服务以及各子系统的引用。
 * 各系统通过上下文互相访问，彼此之间不持有状态。
 */
import type { Scenario, GameState, FactionState, FactionRole, GameModeDef, EndingDef } from './types';
import { findMode, endingForMode } from './Modes';
import { RandomService } from './RandomService';
import { dateOfTurn } from './Format';
import { activateScenario } from './ScenarioTerms';
import type { EffectSystem } from './EffectSystem';
import type { ConditionEvaluator } from './ConditionEvaluator';
import type { EconomySystem } from './EconomySystem';
import type { FactionSystem } from './FactionSystem';
import type { PolicySystem } from './PolicySystem';
import type { EventSystem } from './EventSystem';
import type { PoliticsSystem } from './PoliticsSystem';
import type { NewsSystem } from './NewsSystem';
import type { HistorySystem } from './HistorySystem';
import type { EndingSystem } from './EndingSystem';
import type { CrisisSystem } from './CrisisSystem';
import type { CountryState } from './CountryState';

export class GameContext {
    readonly rng: RandomService;
    effects!: EffectSystem;
    conditions!: ConditionEvaluator;
    country!: CountryState;
    economy!: EconomySystem;
    factions!: FactionSystem;
    policies!: PolicySystem;
    events!: EventSystem;
    politics!: PoliticsSystem;
    news!: NewsSystem;
    history!: HistorySystem;
    endings!: EndingSystem;
    crisis!: CrisisSystem;

    constructor(public readonly scenario: Scenario, public readonly state: GameState) {
        this.rng = new RandomService(state);
        activateScenario(scenario.meta);
    }

    /** 当前模式（回合数、结局覆盖） */
    get mode(): GameModeDef {
        return findMode(this.scenario, this.state.mode);
    }

    /** 本局的总回合数 */
    get maxTurns(): number {
        return this.mode.maxTurns;
    }

    /** 当前模式下的结局定义（叠加了模式的覆盖字段） */
    ending(id: string): EndingDef | undefined {
        return endingForMode(this.scenario, this.mode, id);
    }

    dateOf(turn: number): { year: number; month: number } {
        const m = this.scenario.meta;
        return dateOfTurn(m.startYear, m.startMonth, turn);
    }

    /** 按社会角色查找派系状态（剧本中没有该角色时返回 null） */
    role(role: FactionRole): FactionState | null {
        for (const f of this.scenario.factions) {
            if (f.role === role) return this.state.factions[f.id];
        }
        return null;
    }

    get date(): { year: number; month: number } {
        return this.dateOf(this.state.turn);
    }
}
