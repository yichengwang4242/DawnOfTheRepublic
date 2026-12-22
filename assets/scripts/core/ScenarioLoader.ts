/**
 * ScenarioLoader：把剧本的原始 JSON 数据组装为 Scenario，并做完整的引用校验。
 * 加载方式与平台无关：Cocos 端通过 resources 加载 JsonAsset，测试端通过文件系统读取，
 * 二者都只需把 6 个 JSON 对象交给 ScenarioLoader.build()。
 *
 * 一个剧本由以下文件组成（见 assets/resources/scenarios/<id>/）：
 *   scenario.json  元信息、初始状态、经济与政治参数、历史日程、危机规则
 *   factions.json  社会派系
 *   policies.json  政策
 *   events.json    事件
 *   news.json      新闻模板、顾问提示
 *   endings.json   结局
 */
import type { Condition, Effect, EndingDef, EventDef, FactionDef, NewsConfig, PolicyDef, Scenario, ScenarioMeta } from './types';
import { INDICATOR_MAP, DERIVED_NAMES } from './Indicators';

export const SCENARIO_FILES = ['scenario', 'factions', 'policies', 'events', 'news', 'endings'];

export interface RawScenarioBundle {
    scenario: any;
    factions: any;
    policies: any;
    events: any;
    news: any;
    endings: any;
}

export interface ScenarioIndexEntry { id: string; name: string; subtitle: string; description: string }

const FACTION_ATTR_KEYS = ['support', 'influence', 'organization', 'radicalism'];

export class ScenarioLoader {
    static build(raw: RawScenarioBundle): Scenario {
        const meta = raw.scenario as ScenarioMeta;
        const factions = (raw.factions.factions || raw.factions) as FactionDef[];
        const policies = (raw.policies.policies || raw.policies) as PolicyDef[];
        const events = (raw.events.events || raw.events) as EventDef[];
        const news = raw.news as NewsConfig;
        const endings = (raw.endings.endings || raw.endings) as EndingDef[];
        for (const p of policies) {
            p.factionReactions = p.factionReactions || {};
            p.sideEffects = p.sideEffects || [];
            p.summary = p.summary || { immediate: [], ongoing: [], longTerm: [] };
            p.minDuration = p.minDuration || 0;
            p.revokePcCost = p.revokePcCost === undefined ? 1 : p.revokePcCost;
            p.upfrontCost = p.upfrontCost || 0;
            p.delay = p.delay || 0;
        }
        for (const e of events) {
            e.cooldown = e.cooldown || 0;
            e.earliestTurn = e.earliestTurn || 1;
            e.weight = e.weight === undefined ? 10 : e.weight;
        }
        const sc: Scenario = {
            meta, factions, policies, events, news, endings,
            factionMap: {}, policyMap: {}, eventMap: {}, endingMap: {},
        };
        for (const f of factions) sc.factionMap[f.id] = f;
        for (const p of policies) sc.policyMap[p.id] = p;
        for (const e of events) sc.eventMap[e.id] = e;
        for (const e of endings) sc.endingMap[e.id] = e;
        const errors = ScenarioLoader.validate(sc);
        if (errors.length > 0) {
            throw new Error(`剧本「${meta.id}」校验失败：\n` + errors.slice(0, 30).join('\n'));
        }
        return sc;
    }

    static validate(sc: Scenario): string[] {
        const errs: string[] = [];
        const dup = (arr: { id: string }[], kind: string) => {
            const seen: { [k: string]: boolean } = {};
            for (const x of arr) {
                if (seen[x.id]) errs.push(`${kind} id 重复: ${x.id}`);
                seen[x.id] = true;
            }
        };
        dup(sc.factions, '派系');
        dup(sc.policies, '政策');
        dup(sc.events, '事件');
        dup(sc.endings, '结局');

        const checkVar = (v: string, where: string) => {
            if (v === 'turn' || v === 'month' || v === 'year') return;
            const p = v.split('.');
            switch (p[0]) {
                case 'state': if (!INDICATOR_MAP[p[1]]) errs.push(`${where}: 未知指标 ${v}`); return;
                case 'derived': if (!DERIVED_NAMES[p[1]]) errs.push(`${where}: 未知派生指标 ${v}`); return;
                case 'faction':
                    if (!sc.factionMap[p[1]] || FACTION_ATTR_KEYS.indexOf(p[2]) < 0) errs.push(`${where}: 未知派系属性 ${v}`);
                    return;
                case 'flag': case 'lever': case 'delta': return;
                case 'policy': if (!sc.policyMap[p[1]]) errs.push(`${where}: 未知政策 ${v}`); return;
                case 'event': if (!sc.eventMap[p[1]]) errs.push(`${where}: 未知事件 ${v}`); return;
            }
            errs.push(`${where}: 无法识别的变量 ${v}`);
        };
        const checkCond = (c: Condition | undefined, where: string) => {
            if (!c) return;
            if ('all' in c) { c.all.forEach(x => checkCond(x, where)); return; }
            if ('any' in c) { c.any.forEach(x => checkCond(x, where)); return; }
            if ('not' in c) { checkCond(c.not, where); return; }
            if (!(c as any).var) { errs.push(`${where}: 条件缺少 var`); return; }
            checkVar((c as any).var, where);
        };
        const checkTarget = (t: string, where: string, allowLever: boolean) => {
            const p = t.split('.');
            if (p[0] === 'state') { if (!INDICATOR_MAP[p[1]]) errs.push(`${where}: 未知目标 ${t}`); return; }
            if (p[0] === 'faction') { if (!sc.factionMap[p[1]] || FACTION_ATTR_KEYS.indexOf(p[2]) < 0) errs.push(`${where}: 未知目标 ${t}`); return; }
            if (p[0] === 'flag') return;
            if (p[0] === 'lever' && allowLever) return;
            errs.push(`${where}: 无法修改的目标 ${t}`);
        };
        const checkEffects = (effs: Effect[] | undefined, where: string) => {
            if (!effs) return;
            for (const e of effs) {
                const t = (e as any).type || 'change';
                switch (t) {
                    case 'change': {
                        const c = e as any;
                        checkTarget(c.target, where, false);
                        if (c.add === undefined && c.mul === undefined && c.set === undefined) errs.push(`${where}: 效果缺少数值`);
                        break;
                    }
                    case 'modifier': checkTarget((e as any).target, where, true); if (!((e as any).duration > 0)) errs.push(`${where}: 修正缺少持续时间`); break;
                    case 'opinion': if (!sc.factionMap[(e as any).faction]) errs.push(`${where}: 未知派系 ${(e as any).faction}`); break;
                    case 'schedule': if (!sc.eventMap[(e as any).event]) errs.push(`${where}: 后续事件不存在 ${(e as any).event}`); break;
                    case 'delayed': checkEffects((e as any).effects, where); break;
                    case 'chance': checkEffects((e as any).effects, where); checkEffects((e as any).otherwise, where); break;
                    case 'if': checkCond((e as any).condition, where); checkEffects((e as any).effects, where); checkEffects((e as any).otherwise, where); break;
                    case 'revokePolicy': if (!sc.policyMap[(e as any).policy]) errs.push(`${where}: 政策不存在 ${(e as any).policy}`); break;
                    case 'gameOver': if (!sc.endingMap[(e as any).ending]) errs.push(`${where}: 结局不存在 ${(e as any).ending}`); break;
                    case 'news': case 'election': break;
                    default: errs.push(`${where}: 未知效果类型 ${t}`);
                }
            }
        };

        for (const f of sc.factions) {
            for (const s of f.sensitivities) checkVar(s.var, `派系 ${f.id}`);
        }
        for (const p of sc.policies) {
            const w = `政策 ${p.id}`;
            checkCond(p.conditions, w);
            checkEffects(p.immediate, w);
            checkEffects(p.ongoing, w);
            checkEffects(p.onRevoke, w);
            if (p.conditional) p.conditional.forEach(c => { checkCond(c.condition, w); checkEffects(c.effects, w); });
            if (p.delayed) p.delayed.forEach(d => checkEffects(d.effects, w));
            for (const fid of Object.keys(p.factionReactions)) if (!sc.factionMap[fid]) errs.push(`${w}: 未知派系 ${fid}`);
            if (p.exclusive) p.exclusive.forEach(x => { if (!sc.policyMap[x]) errs.push(`${w}: 互斥政策不存在 ${x}`); });
        }
        for (const e of sc.events) {
            const w = `事件 ${e.id}`;
            checkCond(e.trigger, w);
            if (e.weightModifiers) e.weightModifiers.forEach(m => checkCond(m.condition, w));
            if (e.options.length < 2 || e.options.length > 4) errs.push(`${w}: 选项数量应为 2-4 个（当前 ${e.options.length}）`);
            const free = e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions);
            if (!free) errs.push(`${w}: 至少需要一个无成本、无条件的选项，避免玩家无路可走`);
            const ids: { [k: string]: boolean } = {};
            for (const o of e.options) {
                if (ids[o.id]) errs.push(`${w}: 选项 id 重复 ${o.id}`);
                ids[o.id] = true;
                checkCond(o.conditions, `${w}/${o.id}`);
                checkEffects(o.effects, `${w}/${o.id}`);
                if (o.followUps) o.followUps.forEach(f => { if (!sc.eventMap[f.event]) errs.push(`${w}/${o.id}: 后续事件不存在 ${f.event}`); });
            }
        }
        for (const se of sc.meta.scheduledEvents) if (!sc.eventMap[se.event]) errs.push(`日程: 事件不存在 ${se.event}`);
        for (const r of sc.meta.crisisRules) {
            checkCond(r.condition, `危机 ${r.id}`);
            checkCond(r.warnCondition, `危机 ${r.id}`);
            if (!sc.endingMap[r.ending]) errs.push(`危机 ${r.id}: 结局不存在 ${r.ending}`);
        }
        for (const en of sc.endings) {
            checkCond(en.requires, `结局 ${en.id}`);
            en.factors.forEach(f => checkVar(f.var, `结局 ${en.id}`));
        }
        if (sc.meta.modes) {
            const ids: { [k: string]: boolean } = {};
            for (const m of sc.meta.modes) {
                const w = `模式 ${m.id}`;
                if (ids[m.id]) errs.push(`${w}: id 重复`);
                ids[m.id] = true;
                if (!(m.maxTurns >= 1) || Math.floor(m.maxTurns) !== m.maxTurns) errs.push(`${w}: 回合数无效 ${m.maxTurns}`);
                if (!m.name || !m.label || !m.endTitle) errs.push(`${w}: 缺少 name / label / endTitle`);
                for (const eid of Object.keys(m.endingOverrides || {})) {
                    const ov = m.endingOverrides![eid];
                    if (!sc.endingMap[eid]) { errs.push(`${w}: 覆盖了不存在的结局 ${eid}`); continue; }
                    checkCond(ov.requires, `${w} / 结局 ${eid}`);
                    if (ov.factors) ov.factors.forEach(f => checkVar(f.var, `${w} / 结局 ${eid}`));
                }
            }
            if (sc.meta.defaultMode && !ids[sc.meta.defaultMode]) errs.push(`默认模式不存在: ${sc.meta.defaultMode}`);
        }
        for (const r of sc.news.rules) checkCond(r.condition, `新闻 ${r.id}`);
        for (const a of sc.news.advisors) checkCond(a.condition, `顾问 ${a.id}`);
        for (const k of Object.keys(sc.meta.initialState)) if (!INDICATOR_MAP[k]) errs.push(`初始状态: 未知指标 ${k}`);
        for (const id of sc.meta.initialPolicies || []) if (!sc.policyMap[id]) errs.push(`开局政策不存在: ${id}`);
        for (const k of sc.meta.sidePanel || []) if (!INDICATOR_MAP[k]) errs.push(`重要指标栏: 未知指标 ${k}`);
        for (const d of sc.meta.dynamics || []) {
            const w = `慢变量 ${d.target}`;
            if (d.target.split('.')[0] !== 'state' || !INDICATOR_MAP[d.target.split('.')[1]]) errs.push(`${w}: 目标必须是已知的 state 指标`);
            if (!(d.speed > 0 && d.speed <= 1)) errs.push(`${w}: speed 应在 (0, 1] 之间`);
            checkCond(d.when, w);
            for (const k of d.components) {
                if (k.var) checkVar(k.var, w);
                else if (typeof k.value !== 'number') errs.push(`${w}: 构成项「${k.label}」既没有 var 也没有 value`);
            }
            for (const f of d.feeds || []) {
                if (['stability', 'legitimacy', 'admin', 'coupRisk'].indexOf(f.into) < 0) errs.push(`${w}: 反馈目标只能是 stability / legitimacy / admin / coupRisk（当前 ${f.into}）`);
                if (typeof f.weight !== 'number' || !f.label) errs.push(`${w}: 反馈缺少 weight 或 label`);
            }
        }
        return errs;
    }
}
