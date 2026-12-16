/**
 * EndingSystem：结局判定。
 * 结局不是由单一指标决定的：每个结局有准入条件与多项加权评分因素，
 * 综合国家经济、政治制度、社会稳定、派系状态与政府合法性，选择得分最高的可行结局。
 */
import type { GameContext } from './GameContext';
import type { EndingDef, EndingResult } from './types';
import { clamp, fillTemplate, fmtIndicator } from './Format';
import { term } from './ScenarioTerms';

export class EndingSystem {
    constructor(private ctx: GameContext) {}

    score(def: EndingDef): number {
        let tw = 0;
        let t = 0;
        for (const f of def.factors) {
            const v = Number(this.ctx.conditions.resolve(f.var));
            const n = f.max === f.min ? 0 : clamp((v - f.min) / (f.max - f.min), 0, 1);
            t += f.weight * n;
            tw += Math.abs(f.weight);
        }
        return (tw > 0 ? t / tw : 0) * (def.scoreScale !== undefined ? def.scoreScale : 1);
    }

    rank(): { id: string; name: string; score: number; eligible: boolean }[] {
        return this.ctx.scenario.endings
            .filter(e => !e.earlyOnly)
            .map(e => this.ctx.ending(e.id)!)
            .map(e => ({ id: e.id, name: e.name, score: this.score(e), eligible: this.ctx.conditions.evaluate(e.requires) }))
            .sort((a, b) => b.score - a.score);
    }

    /** 回合用尽时的正常结局 */
    evaluate(): string {
        const ranked = this.rank();
        const best = ranked.find(r => r.eligible);
        if (best) return best.id;
        return ranked.length > 0 ? ranked[ranked.length - 1].id : this.ctx.scenario.endings[0].id;
    }

    finish(endingId: string, early: boolean): void {
        const ctx = this.ctx;
        const s = ctx.state;
        if (s.phase === 'ended') return;
        const def = ctx.ending(endingId);
        if (!def) throw new Error('未知结局: ' + endingId);
        const vars = ctx.news.templateVars();
        const c = s.country;
        const highlights: string[] = [];
        highlights.push(`执政 ${s.turn} 个月（${vars.date}）`);
        highlights.push(`工业生产指数 ${c.industrialOutput.toFixed(1)}，失业率 ${fmtIndicator('unemployment', c.unemployment)}，通胀 ${fmtIndicator('inflation', c.inflation)}`);
        highlights.push(`社会稳定 ${c.stability.toFixed(0)}，政府合法性 ${c.legitimacy.toFixed(0)}，民主制度巩固度 ${c.democraticNorms.toFixed(0)}`);
        highlights.push(`国库 ${fmtIndicator('treasury', c.treasury)}，政府债务 ${fmtIndicator('debt', c.debt)}`);
        const enacted = Object.keys(s.policyRecords).filter(k => s.policyRecords[k].enactedCount > 0).map(k => ctx.scenario.policyMap[k].name);
        if (enacted.length) highlights.push('推行过的政策：' + enacted.join('、'));
        if (s.stats.emergencyDecrees > 0) highlights.push(`以${term('decree', '紧急法令')}绕过${term('parliament', '议会')} ${s.stats.emergencyDecrees} 次`);
        const fs = ctx.scenario.factions.map(f => `${f.shortName}${s.factions[f.id].support.toFixed(0)}`).join(' · ');
        highlights.push('各阶层支持度：' + fs);
        const result: EndingResult = {
            id: def.id,
            name: def.name,
            tone: def.tone,
            description: fillTemplate(def.description, vars),
            epilogue: fillTemplate(def.epilogue, vars),
            early,
            turn: s.turn,
            scores: this.rank(),
            highlights,
        };
        s.ending = result;
        s.phase = 'ended';
        s.pendingEvents = [];
    }
}
