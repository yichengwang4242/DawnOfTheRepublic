/**
 * NewsSystem：根据本回合实际发生的事件、政策与国家状态，用预设模板生成报纸与月度国情报告。
 * 不依赖任何外部 AI 服务；新闻是玩家理解政策后果的重要反馈。
 */
import { RandomService } from './RandomService';
import type { GameContext } from './GameContext';
import type { MonthlyReport, NewsArticle, Newspaper, ReportLine } from './types';
import { annualize, dateLabel, fillTemplate, fmtBig, fmtIndicator, fmtIndicatorDelta, fmtMoney, fmtPct, fmtSigned } from './Format';
import { INDICATOR_MAP } from './Indicators';
import { moneyStep } from './ScenarioTerms';

const REPORT_KEYS = ['treasury', 'revenue', 'expenditure', 'industrialOutput', 'unemployment', 'inflation', 'foodSupply', 'stability', 'legitimacy', 'internationalRelations', 'parliamentSupport'];

export class NewsSystem {
    constructor(private ctx: GameContext) {}

    templateVars(): { [k: string]: string | number } {
        const ctx = this.ctx;
        const s = ctx.state;
        const c = s.country;
        const d = ctx.country.derived();
        const { year, month } = ctx.date;
        const h = s.history;
        const prev = h.length >= 2 ? h[h.length - 2].values : null;
        const last = h.length >= 1 ? h[h.length - 1].values : null;
        const delta = (k: string) => (prev && last ? (last[k] || 0) - (prev[k] || 0) : 0);
        const vars: { [k: string]: string | number } = {
            year, month, date: dateLabel(year, month),
            unemployment: fmtPct(c.unemployment),
            unemploymentDelta: fmtSigned(delta('unemployment'), 1),
            inflation: fmtPct(annualize(c.inflation), 0),
            inflationMonthly: fmtPct(c.inflation, 1),
            treasury: fmtMoney(c.treasury),
            debt: fmtMoney(c.debt),
            deficit: fmtMoney(Math.abs(d.deficit)),
            revenue: fmtMoney(c.revenue),
            expenditure: fmtMoney(c.expenditure),
            output: c.industrialOutput.toFixed(1),
            outputDelta: fmtSigned(delta('industrialOutput'), 1),
            priceIndex: fmtBig(c.priceLevel),
            realWage: d.realWage.toFixed(0),
            food: c.foodSupply.toFixed(0),
            stability: c.stability.toFixed(0),
            legitimacy: c.legitimacy.toFixed(0),
            intl: fmtSigned(c.internationalRelations, 0),
            reparations: fmtMoney(c.reparations),
            parliament: c.parliamentSupport.toFixed(0) + '%',
            strikes: c.strikeIntensity.toFixed(0),
            credibility: c.currencyCredibility.toFixed(0),
            coupRisk: d.coupRisk.toFixed(0),
            challenger: (c.challenger || 0).toFixed(0) + '%',
            violence: (c.violence || 0).toFixed(0),
            conspiracy: (c.conspiracy || 0).toFixed(0),
            runway: d.runwayMonths >= 99 ? '充裕' : d.runwayMonths.toFixed(1) + '个月',
            printed: fmtMoney((s.financing.printing || 0) + (s.financing.credit || 0)),
            bonds: fmtMoney(s.financing.bonds || 0),
            newspaper: ctx.scenario.meta.newspaperName,
        };
        for (const f of ctx.scenario.factions) vars['support_' + f.id] = s.factions[f.id].support.toFixed(0);
        return vars;
    }

    /** 回合结算末尾调用：为刚刚结束的月份生成报纸 */
    generate(): Newspaper {
        const ctx = this.ctx;
        const s = ctx.state;
        const cfg = ctx.scenario.news;
        // 排版、配文的抽取不消耗模拟随机数。按期号复现，不增加存档字段。
        const press = new RandomService({ rngState: RandomService.seedState(s.seed ^ Math.imul(s.turn, 0x45d9f3b)) });
        const vars = this.templateVars();
        const items: NewsArticle[] = [];
        for (const n of s.turnActions.news) items.push(n);
        for (const pid of s.turnActions.enacted) {
            const pol = ctx.scenario.policyMap[pid];
            const tpl = pol.news || cfg.policyEnacted;
            const v = { ...vars, policy: pol.name };
            items.push({ headline: fillTemplate(tpl.headline, v), body: fillTemplate(tpl.body, v), section: '政令', priority: 55 });
        }
        for (const pid of s.turnActions.revoked) {
            const pol = ctx.scenario.policyMap[pid];
            const v = { ...vars, policy: pol.name };
            items.push({ headline: fillTemplate(cfg.policyRevoked.headline, v), body: fillTemplate(cfg.policyRevoked.body, v), section: '政令', priority: 45 });
        }
        for (const r of cfg.rules) {
            if (!ctx.conditions.evaluate(r.condition)) continue;
            items.push({
                headline: fillTemplate(press.pick(r.headline), vars),
                body: fillTemplate(press.pick(r.body), vars),
                section: r.section || '国内',
                priority: r.priority,
            });
        }
        // 稳定排序：优先级高者在前
        const indexed = items.map((it, i) => ({ it, i }));
        indexed.sort((a, b) => b.it.priority - a.it.priority || a.i - b.i);
        const sorted = indexed.map(x => x.it);
        const fillers = cfg.fillers.slice();
        while (sorted.length < 4 && fillers.length > 0) {
            const k = Math.floor(press.next() * fillers.length);
            const f = fillers.splice(k, 1)[0];
            sorted.push({ headline: fillTemplate(f.headline, vars), body: fillTemplate(f.body, vars), section: '社会', priority: 1 });
        }
        const c = s.country;
        const { year, month } = ctx.date;
        const paper: Newspaper = {
            turn: s.turn,
            year,
            month,
            masthead: ctx.scenario.meta.newspaperName,
            issue: s.turn,
            headline: sorted[0],
            articles: sorted.slice(1, 6),
            market: [
                `物价指数 ${fmtBig(c.priceLevel)}（本月 ${fmtSigned(c.inflation, 1)}%）`,
                `失业率 ${fmtPct(c.unemployment)}`,
                `工业生产 ${c.industrialOutput.toFixed(1)}（${INDICATOR_MAP['industrialOutput'].unit}）`,
                `国库 ${fmtMoney(c.treasury)}`,
                `国债 ${fmtMoney(c.debt)}`,
            ],
        };
        s.newspapers.push(paper);
        return paper;
    }

    /** 新回合开始时生成国情报告 */
    buildReport(): MonthlyReport {
        const ctx = this.ctx;
        const s = ctx.state;
        const c = s.country;
        const h = s.history;
        const last = h.length >= 1 ? h[h.length - 1].values : null;
        const prev = h.length >= 2 ? h[h.length - 2].values : null;
        const lines: ReportLine[] = [];
        for (const k of REPORT_KEYS) {
            const def = INDICATOR_MAP[k];
            const v = c[k];
            const d = last && prev ? (last[k] || 0) - (prev[k] || 0) : 0;
            const eps = def.kind === 'currency' ? 2 * moneyStep() : 0.05;
            const trend: 'up' | 'down' | 'flat' = d > eps ? 'up' : d < -eps ? 'down' : 'flat';
            let good: boolean | null = null;
            if (trend !== 'flat' && def.higherIsBetter !== null) good = (trend === 'up') === def.higherIsBetter;
            if (k === 'inflation' && trend !== 'flat') good = trend === 'down';
            lines.push({ label: def.name, value: fmtIndicator(k, v), delta: trend === 'flat' ? '持平' : fmtIndicatorDelta(k, d), trend, good });
        }
        const vars = this.templateVars();
        const adv = ctx.scenario.news.advisors
            .filter(a => ctx.conditions.evaluate(a.condition))
            .sort((a, b) => b.priority - a.priority)
            .slice(0, 4)
            .map(a => ({ speaker: a.speaker, text: fillTemplate(a.text, vars) }));
        const { year, month } = ctx.date;
        const report: MonthlyReport = {
            turn: s.turn,
            title: `国家状况报告 · ${dateLabel(year, month)}`,
            lines,
            advisors: adv,
            warnings: s.warnings.map(w => `${w.name}：${w.text}`),
        };
        s.report = report;
        return report;
    }
}
