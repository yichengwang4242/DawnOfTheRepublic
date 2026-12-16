/**
 * PolicySystem：政策的实施、撤销与持续效果。
 *
 * 政策效果分四类：
 *   - 即时效果 immediate：实施时立即生效
 *   - 持续效果 levers/ongoing：生效后每回合参与国家状态计算（经济杠杆或直接效果）
 *   - 延迟效果 delayed：实施后若干回合触发（可要求政策届时仍在实施）
 *   - 条件效果 conditional：生效期间每回合检查条件，满足时才产生
 *
 * 限制：政治资本、财政前期投入、每月改革数量（取决于行政能力）、议会多数（否则须以紧急法令推行）、
 * 撤销后冷却期（防止反复实施/撤销刷取即时效果）。
 */
import type { GameContext } from './GameContext';
import type { ActionResult, Dict, PolicyStatus, PolicyDef } from './types';
import { term } from './ScenarioTerms';

/** 成本类杠杆：按面值计算，不受政策执行效率影响 */
const COST_LEVER_PREFIXES = ['spending.', 'incomeTaxRate', 'corporateTaxRate', 'consumptionTaxRate', 'moneyCredit', 'priceControl'];

export function isCostLever(k: string): boolean {
    for (const p of COST_LEVER_PREFIXES) if (k.indexOf(p) === 0) return true;
    return false;
}

export class PolicySystem {
    constructor(private ctx: GameContext) {}

    /** 汇总所有生效政策与持续修正的经济杠杆 */
    computeLevers(): Dict<number> {
        const s = this.ctx.state;
        const out: Dict<number> = {};
        const eff = this.ctx.country.derived().efficiency;
        for (const id of Object.keys(s.policies)) {
            const ap = s.policies[id];
            if (s.turn < ap.inEffectFrom) continue;
            const def = this.ctx.scenario.policyMap[id];
            if (!def.levers) continue;
            for (const k of Object.keys(def.levers)) {
                const v = def.levers[k] * (isCostLever(k) ? 1 : eff);
                out[k] = (out[k] || 0) + v;
            }
        }
        this.ctx.effects.modifierLevers(out);
        return out;
    }

    /** 每项杠杆的来源（调试面板 / 工具提示） */
    leverSources(): { lever: string; source: string; value: number }[] {
        const s = this.ctx.state;
        const res: { lever: string; source: string; value: number }[] = [];
        const eff = this.ctx.country.derived().efficiency;
        for (const id of Object.keys(s.policies)) {
            const ap = s.policies[id];
            const def = this.ctx.scenario.policyMap[id];
            if (!def.levers) continue;
            const inEffect = s.turn >= ap.inEffectFrom;
            for (const k of Object.keys(def.levers)) {
                res.push({ lever: k, source: def.name + (inEffect ? '' : '（筹备中）'), value: inEffect ? def.levers[k] * (isCostLever(k) ? 1 : eff) : 0 });
            }
        }
        for (const m of s.modifiers) {
            if (m.target.startsWith('lever.')) res.push({ lever: m.target.substring(6), source: m.label + `（剩余${m.remaining}月）`, value: m.add });
        }
        return res;
    }

    def(id: string): PolicyDef {
        const d = this.ctx.scenario.policyMap[id];
        if (!d) throw new Error('未知政策: ' + id);
        return d;
    }

    reformsThisTurn(): number {
        return this.ctx.state.turnActions.enacted.length;
    }

    status(id: string): PolicyStatus {
        const ctx = this.ctx;
        const s = ctx.state;
        const def = this.def(id);
        const ap = s.policies[id];
        const rec = s.policyRecords[id];
        const c = s.country;
        const reasons: string[] = [];
        const revokeReasons: string[] = [];
        const needsDecree = def.requiresParliament && c.parliamentSupport < 50;
        let pcCost = def.pcCost;
        if (needsDecree) pcCost += Math.max(0, ctx.scenario.meta.politics.decreePcSurcharge - ((s.flags['article48_broad'] || 0) > 0 ? 1 : 0));
        const explain = ctx.conditions.explain(def.conditions);
        if (s.phase !== 'playing') reasons.push('游戏已结束');
        if (ap) {
            reasons.push('该政策正在实施');
        } else {
            if (def.exclusive) {
                for (const x of def.exclusive) {
                    if (s.policies[x]) reasons.push(`与正在实施的「${this.def(x).name}」冲突`);
                }
            }
            if (def.conditions && !ctx.conditions.evaluate(def.conditions)) reasons.push('不满足实施条件');
            if (c.politicalCapital < pcCost) reasons.push(`政治资本不足（需要 ${pcCost} 点）`);
            if (def.upfrontCost > 0 && c.treasury < def.upfrontCost) reasons.push('国库资金不足以支付前期投入');
            const maxR = ctx.country.derived().maxReforms;
            if (this.reformsThisTurn() >= maxR) reasons.push(`本月已推行 ${maxR} 项改革（受行政能力限制）`);
            if (rec && rec.lastRevoked >= 0 && s.turn - rec.lastRevoked < ctx.scenario.meta.politics.revokeCooldown) {
                reasons.push(`刚刚撤销，${ctx.scenario.meta.politics.revokeCooldown - (s.turn - rec.lastRevoked)} 个月内不能重新实施`);
            }
        }
        let turnsActive = 0;
        if (ap) {
            turnsActive = s.turn - ap.enactedTurn;
            if (!def.revocable) revokeReasons.push('该政策实施后不可撤销');
            if (turnsActive < def.minDuration) revokeReasons.push(`至少须实施 ${def.minDuration} 个月（已实施 ${turnsActive} 个月）`);
            if (c.politicalCapital < def.revokePcCost) revokeReasons.push(`政治资本不足（撤销需要 ${def.revokePcCost} 点）`);
            if (s.turnActions.enacted.indexOf(id) >= 0) revokeReasons.push('本月刚刚实施');
        } else {
            revokeReasons.push('政策未实施');
        }
        if (s.phase !== 'playing') revokeReasons.push('游戏已结束');
        return {
            id,
            active: !!ap,
            inEffect: !!ap && s.turn >= ap.inEffectFrom,
            turnsActive,
            canEnact: reasons.length === 0,
            canRevoke: revokeReasons.length === 0,
            needsDecree,
            pcCost,
            reasons,
            revokeReasons,
            conditionExplain: explain,
        };
    }

    enact(id: string): ActionResult {
        const ctx = this.ctx;
        const s = ctx.state;
        const st = this.status(id);
        if (!st.canEnact) return { ok: false, message: st.reasons.join('；'), changes: [] };
        const def = this.def(id);
        const src = 'policy:' + id;
        const fx = ctx.effects;
        fx.beginCapture();
        fx.add('state.politicalCapital', -st.pcCost, src, `实施「${def.name}」`);
        s.stats.pcSpent += st.pcCost;
        if (def.upfrontCost > 0) fx.add('state.treasury', -def.upfrontCost, src, `「${def.name}」前期投入`);
        if (st.needsDecree) {
            fx.add('state.democraticNorms', -4, src, `以${term('decree', '紧急法令')}绕过${term('parliament', '议会')}`);
            fx.add('state.legitimacy', -2, src, `以${term('decree', '紧急法令')}绕过${term('parliament', '议会')}`);
            fx.add('flag.decrees', 1, src, term('decree', '紧急法令'));
            s.stats.emergencyDecrees++;
        }
        s.policies[id] = { id, enactedTurn: s.turn, inEffectFrom: s.turn + def.delay, viaDecree: st.needsDecree };
        const rec = s.policyRecords[id] || (s.policyRecords[id] = { enactedCount: 0, lastEnacted: -1, lastRevoked: -1, turnsInEffect: 0 });
        rec.enactedCount++;
        rec.lastEnacted = s.turn;
        s.stats.policiesEnacted++;
        // 派系的即时反应
        for (const fid of Object.keys(def.factionReactions)) {
            fx.add(`faction.${fid}.support`, def.factionReactions[fid] * 0.4, src, `对「${def.name}」的反应`);
        }
        fx.applyAll(def.immediate, src, def.name);
        if (def.delayed) {
            for (const d of def.delayed) {
                s.delayed.push({
                    dueTurn: s.turn + d.delay,
                    effects: d.effects,
                    label: d.label || `${def.name}（长期效果）`,
                    source: src,
                    policyId: d.requiresActive === false ? undefined : id,
                });
            }
        }
        s.turnActions.enacted.push(id);
        ctx.conditions.invalidate();
        const changes = fx.endCapture();
        return { ok: true, message: st.needsDecree ? `已以${term('decree', '紧急法令')}推行「${def.name}」` : `已推行「${def.name}」`, changes };
    }

    revoke(id: string): ActionResult {
        const st = this.status(id);
        if (!st.canRevoke) return { ok: false, message: st.revokeReasons.join('；'), changes: [] };
        const def = this.def(id);
        const fx = this.ctx.effects;
        fx.beginCapture();
        fx.add('state.politicalCapital', -def.revokePcCost, 'policy:' + id, `撤销「${def.name}」`);
        this.ctx.state.stats.pcSpent += def.revokePcCost;
        this.removePolicy(id, 'policy:' + id);
        this.ctx.state.turnActions.revoked.push(id);
        const changes = fx.endCapture();
        return { ok: true, message: `已撤销「${def.name}」`, changes };
    }

    /** 由事件强制终止的政策（例如法院裁决、联盟破裂） */
    forceRevoke(id: string, source: string): void {
        if (!this.ctx.state.policies[id]) return;
        this.removePolicy(id, source);
        this.ctx.state.turnActions.revoked.push(id);
    }

    private removePolicy(id: string, source: string): void {
        const s = this.ctx.state;
        const def = this.def(id);
        const fx = this.ctx.effects;
        delete s.policies[id];
        const rec = s.policyRecords[id];
        if (rec) rec.lastRevoked = s.turn;
        for (const fid of Object.keys(def.factionReactions)) {
            fx.add(`faction.${fid}.support`, -def.factionReactions[fid] * 0.3, source, `对撤销「${def.name}」的反应`);
        }
        fx.applyAll(def.onRevoke, source, `撤销${def.name}`);
        // 清除该政策尚未到期、要求政策存续的延迟效果
        s.delayed = s.delayed.filter(d => d.policyId !== id);
        this.ctx.conditions.invalidate();
    }

    /** 回合结算：持续效果与条件效果 */
    tick(): void {
        const s = this.ctx.state;
        const fx = this.ctx.effects;
        for (const id of Object.keys(s.policies)) {
            const ap = s.policies[id];
            if (s.turn < ap.inEffectFrom) continue;
            const def = this.def(id);
            const src = 'policy:' + id;
            const rec = s.policyRecords[id];
            if (rec) rec.turnsInEffect++;
            fx.applyAll(def.ongoing, src, def.name);
            if (def.conditional) {
                for (const cd of def.conditional) {
                    if (this.ctx.conditions.evaluate(cd.condition)) fx.applyAll(cd.effects, src, cd.label);
                }
            }
        }
    }

    /** 当前所有政策的每月财政净成本（预估，供界面显示） */
    monthlyCost(id: string): number {
        const def = this.def(id);
        if (!def.levers) return 0;
        let cost = 0;
        for (const k of Object.keys(def.levers)) {
            if (k === 'spending.reliefPerPoint') cost += def.levers[k] * this.ctx.state.country.unemployment;
            else if (k.indexOf('spending.') === 0) cost += def.levers[k];
        }
        return cost;
    }
}
