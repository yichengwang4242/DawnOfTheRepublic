/**
 * FactionSystem：社会派系的状态与行为。
 *
 * 支持度向“目标支持度”渐进调整。目标 = 基础倾向 + 对国家状况的敏感项 + 对现行政策的态度 + 持续性看法。
 * 每个组成部分都记录在 state.drivers['faction.<id>.support'] 中，用于向玩家解释派系变化原因。
 *
 * 派系行为会实际影响国家：
 *   - 工人：支持度低、组织强、激进时引发罢工（压低产出、税收与稳定）
 *   - 农民：支持度决定农业产出配合度；抵制价格管制时囤粮（经济系统读取）
 *   - 资本家：支持度决定投资信心与产能增长（经济系统读取）
 *   - 中产阶级：激进化会侵蚀政府合法性（政治系统读取）
 *   - 军官：低支持高激进形成政变风险（派生指标 coupRisk）
 *   - 官僚：低支持时消极怠工，降低行政能力与政策执行效率
 */
import type { GameContext } from './GameContext';
import type { Dict } from './types';
import { clamp } from './Format';
import { term } from './ScenarioTerms';

export class FactionSystem {
    constructor(private ctx: GameContext) {}

    /** 每个派系的支持度目标构成（不修改状态） */
    supportComponents(id: string): { label: string; value: number }[] {
        const ctx = this.ctx;
        const def = ctx.scenario.factionMap[id];
        const s = ctx.state;
        const comps: { label: string; value: number }[] = [{ label: '基本政治倾向', value: def.baseSupport }];
        for (const sen of def.sensitivities) {
            const v = Number(ctx.conditions.resolve(sen.var));
            let x = sen.weight * (v - sen.ref);
            x = clamp(x, sen.min !== undefined ? sen.min : -100, sen.max !== undefined ? sen.max : 100);
            if (Math.abs(x) >= 0.05) comps.push({ label: sen.label, value: x });
        }
        for (const pid of Object.keys(s.policies)) {
            const pol = ctx.scenario.policyMap[pid];
            const r = pol.factionReactions[id];
            if (!r) continue;
            const active = s.policies[pid];
            const factor = s.turn >= active.inEffectFrom ? 1 : 0.5;
            comps.push({ label: `政策：${pol.name}`, value: r * factor });
        }
        const agg: Dict<number> = {};
        for (const o of s.opinions) {
            if (o.faction !== id) continue;
            agg[o.label] = (agg[o.label] || 0) + o.value;
        }
        for (const k of Object.keys(agg)) comps.push({ label: k, value: agg[k] });
        return comps;
    }

    supportTarget(id: string): number {
        let t = 0;
        for (const c of this.supportComponents(id)) t += c.value;
        return clamp(t, 0, 100);
    }

    /** 派系行为：在经济结算前更新罢工、官僚怠工等 */
    behaviors(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const c = s.country;
        const fx = ctx.effects;
        const levers = ctx.policies.computeLevers();
        const w = ctx.role('labor');
        if (w) {
            const realWage = c.wageIndex / c.priceLevel * 100;
            const comps = [
                { label: '工人对政府不满', value: Math.max(0, 50 - w.support) * 1.1 * (w.organization / 70) * (0.5 + w.radicalism / 100) },
                { label: '激进派煽动', value: Math.max(0, w.radicalism - 40) * 0.5 },
                { label: '实际工资下降', value: Math.max(0, 95 - realWage) * 0.6 },
                { label: '临时事件', value: levers['strikes'] || 0 },
            ];
            const base = ctx.scenario.meta.economy.strikeBase || 0;
            if (base) comps.unshift({ label: '新工会接连罢工', value: base });
            let t = 0;
            for (const x of comps) t += x.value;
            const damp = clamp(levers['strikeDampening'] || 0, 0, 0.8);
            if (damp > 0) comps.push({ label: '劳资协商制度', value: -t * damp });
            t = clamp(t * (1 - damp), 0, 100);
            s.drivers['state.strikeIntensity'] = { target: t, components: comps };
            fx.add('state.strikeIntensity', 0.5 * (t - c.strikeIntensity), 'faction:workers:strikes', '劳资冲突');
        }
        const b = ctx.role('bureaucracy');
        if (b && b.support < 35) {
            fx.add('state.adminCapacity', -(35 - b.support) * 0.04, 'faction:bureaucrats', term('behavior.bureaucracy', '官僚消极怠工'));
        }
        const mid = ctx.role('middle');
        if (mid && mid.radicalism > 55) {
            fx.add('state.legitimacy', -(mid.radicalism - 55) * 0.04, 'faction:middle', term('behavior.middle', '中产阶级转向激进政党'));
        }
        const off = ctx.role('military');
        if (off && off.radicalism > 60 && off.support < 35) {
            fx.add('state.stability', -(off.radicalism - 60) * 0.05, 'faction:officers', term('behavior.military', '军中密谋传闻'));
        }
    }

    /** 回合结算：支持度、激进程度、组织能力、影响力的动态 */
    update(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const fx = ctx.effects;
        const levers = ctx.policies.computeLevers();
        // 先计算所有目标，避免同一回合内互相影响顺序
        const targets: Dict<{ target: number; comps: { label: string; value: number }[] }> = {};
        for (const def of ctx.scenario.factions) {
            const comps = this.supportComponents(def.id);
            let t = 0;
            for (const x of comps) t += x.value;
            targets[def.id] = { target: clamp(t, 0, 100), comps };
        }
        for (const def of ctx.scenario.factions) {
            const id = def.id;
            const st = s.factions[id];
            const tg = targets[id];
            s.drivers[`faction.${id}.support`] = { target: tg.target, components: tg.comps };
            fx.add(`faction.${id}.support`, 0.18 * (tg.target - st.support), 'faction:' + id + ':opinion', '民意变化');
            const radTarget = clamp(def.baseRadicalism + 0.8 * (50 - st.support) + (levers['radicalism.' + id] || 0), 0, 100);
            s.drivers[`faction.${id}.radicalism`] = {
                target: radTarget,
                components: [
                    { label: '基础激进倾向', value: def.baseRadicalism },
                    { label: '对政府的不满', value: 0.8 * (50 - st.support) },
                    { label: '政策影响', value: levers['radicalism.' + id] || 0 },
                ],
            };
            fx.add(`faction.${id}.radicalism`, 0.08 * (radTarget - st.radicalism), 'faction:' + id + ':radical', '政治情绪');
            const orgTarget = clamp(def.baseOrganization + (levers['organization.' + id] || 0), 0, 100);
            fx.add(`faction.${id}.organization`, 0.04 * (orgTarget - st.organization), 'faction:' + id + ':org', '组织发展');
            const infTarget = clamp(def.baseInfluence + (levers['influence.' + id] || 0), 0, 100);
            fx.add(`faction.${id}.influence`, 0.03 * (infTarget - st.influence), 'faction:' + id + ':inf', '影响力回归');
        }
        // 持续性看法到期
        for (const o of s.opinions) o.remaining--;
        s.opinions = s.opinions.filter(o => o.remaining > 0);
    }
}
