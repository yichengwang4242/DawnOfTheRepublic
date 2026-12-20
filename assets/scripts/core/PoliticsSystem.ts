/**
 * PoliticsSystem：社会稳定度、政府合法性、行政能力、民主制度、议会与政治资本。
 * 这些指标综合了派系状态与经济状况，构成“国家是否还能被治理”的核心反馈。
 */
import type { GameContext } from './GameContext';
import { clamp } from './Format';

export class PoliticsSystem {
    constructor(private ctx: GameContext) {}

    stabilityComponents(): { label: string; value: number }[] {
        const c = this.ctx.state.country;
        const d = this.ctx.country.derived();
        const L = this.ctx.policies.computeLevers();
        return [
            { label: '基准', value: 64 },
            { label: '权势集团支持', value: 0.4 * (d.powerSupport - 50) },
            { label: '派系激进化', value: -0.45 * (d.powerRadicalism - 30) },
            { label: '罢工', value: -0.35 * c.strikeIntensity },
            { label: '失业', value: -1.0 * Math.max(0, c.unemployment - 6) },
            { label: '粮食短缺', value: -0.5 * Math.max(0, 92 - c.foodSupply) },
            { label: '通货膨胀', value: -Math.min(35, 1.2 * Math.max(0, c.inflation - 4)) },
            { label: '政府合法性', value: 0.15 * (c.legitimacy - 50) },
            { label: '政策与事件', value: L['stability'] || 0 },
            ...this.feeds('stability'),
        ];
    }

    legitimacyComponents(): { label: string; value: number }[] {
        const c = this.ctx.state.country;
        const d = this.ctx.country.derived();
        const L = this.ctx.policies.computeLevers();
        return [
            { label: '基准', value: 42 },
            { label: '民众支持', value: 0.45 * (d.popularSupport - 50) },
            { label: '民主制度', value: 0.2 * (c.democraticNorms - 50) },
            { label: '失业', value: -0.9 * Math.max(0, c.unemployment - 8) },
            { label: '通货膨胀', value: -Math.min(25, 0.6 * Math.max(0, c.inflation - 3)) },
            { label: '粮食短缺', value: -0.3 * Math.max(0, 90 - c.foodSupply) },
            { label: '国际地位', value: 0.08 * c.internationalRelations },
            { label: '社会秩序', value: 0.1 * (c.stability - 50) },
            { label: '政策与事件', value: L['legitimacy'] || 0 },
            ...this.feeds('legitimacy'),
        ];
    }

    adminComponents(): { label: string; value: number }[] {
        const c = this.ctx.state.country;
        const b = this.ctx.role('bureaucracy');
        const L = this.ctx.policies.computeLevers();
        return [
            { label: '基准', value: 32 },
            { label: '官僚支持', value: 0.35 * (b ? b.support : 50) },
            { label: '社会秩序', value: 0.15 * c.stability },
            { label: '恶性通胀', value: -Math.min(25, 1.0 * Math.max(0, c.inflation - 10)) },
            { label: '政策与事件', value: L['admin'] || 0 },
            ...this.feeds('admin'),
        ];
    }

    /** 剧本慢变量的反馈（如哥伦比亚剧本的乡间暴力压低稳定与合法性） */
    private feeds(into: 'stability' | 'legitimacy' | 'admin'): { label: string; value: number }[] {
        const out: { label: string; value: number }[] = [];
        const c = this.ctx.state.country;
        for (const d of this.ctx.scenario.meta.dynamics || []) {
            const key = d.target.split('.')[1];
            for (const f of d.feeds || []) {
                if (f.into !== into) continue;
                let v = f.weight * ((c[key] || 0) - (f.ref ?? 0));
                if (f.min !== undefined) v = Math.max(f.min, v);
                if (f.max !== undefined) v = Math.min(f.max, v);
                out.push({ label: f.label, value: v });
            }
        }
        return out;
    }

    private sum(xs: { value: number }[]): number {
        let t = 0;
        for (const x of xs) t += x.value;
        return t;
    }

    update(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const c = s.country;
        const fx = ctx.effects;
        const L = ctx.policies.computeLevers();

        const stC = this.stabilityComponents();
        const stT = clamp(this.sum(stC), 0, 100);
        s.drivers['state.stability'] = { target: stT, components: stC };
        fx.add('state.stability', 0.25 * (stT - c.stability), 'politics:stability', '社会秩序调整');

        const lgC = this.legitimacyComponents();
        const lgT = clamp(this.sum(lgC), 0, 100);
        s.drivers['state.legitimacy'] = { target: lgT, components: lgC };
        fx.add('state.legitimacy', 0.15 * (lgT - c.legitimacy), 'politics:legitimacy', '民心向背');

        const adC = this.adminComponents();
        const adT = clamp(this.sum(adC), 0, 100);
        s.drivers['state.adminCapacity'] = { target: adT, components: adC };
        fx.add('state.adminCapacity', 0.06 * (adT - c.adminCapacity), 'politics:admin', '国家机器运转');

        // 民主制度：长期稳定的宪政运作会巩固它，动荡与紧急权力会侵蚀它
        if (c.stability > 50 && c.legitimacy > 50) fx.add('state.democraticNorms', 0.25, 'politics:norms', '宪政运作逐步巩固');
        if (c.stability < 25) fx.add('state.democraticNorms', -0.3, 'politics:norms', '动荡侵蚀法治');
        if (L['norms']) fx.add('state.democraticNorms', L['norms'], 'policy:levers', '政策影响');

        // 议会：议员随民意缓慢倒戈
        const implied = this.impliedParliament();
        fx.add('state.parliamentSupport', 0.03 * (implied - c.parliamentSupport), 'politics:parliament', '议员随民意转向');

        // 政治资本
        const p = ctx.scenario.meta.politics;
        let income = p.pcBase + Math.floor(c.legitimacy / 25) + (c.parliamentSupport >= 50 ? 1 : 0) + (c.stability >= 60 ? 1 : 0) - (c.stability < 25 ? 1 : 0);
        income = Math.max(1, income);
        const before = c.politicalCapital;
        fx.add('state.politicalCapital', income, 'politics:pc', '每月政治资本收入');
        s.stats.pcEarned += c.politicalCapital - before;

        this.updateDynamics();
    }

    /** 剧本自定义的慢变量（如法国剧本中路易-拿破仑的声望）：按构成项求目标，再缓慢靠拢 */
    private updateDynamics(): void {
        const ctx = this.ctx;
        const s = ctx.state;
        const defs = ctx.scenario.meta.dynamics || [];
        if (!defs.length) return;
        ctx.conditions.invalidate();
        for (const d of defs) {
            if (d.when && !ctx.conditions.evaluate(d.when)) continue;
            const comps: { label: string; value: number }[] = [];
            for (const k of d.components) {
                let v: number;
                if (k.var) {
                    const raw = Number(ctx.conditions.resolve(k.var)) || 0;
                    v = (k.weight ?? 1) * (raw - (k.ref ?? 0));
                    if (k.min !== undefined) v = Math.max(k.min, v);
                    if (k.max !== undefined) v = Math.min(k.max, v);
                } else {
                    v = k.value ?? 0;
                }
                comps.push({ label: k.label, value: v });
            }
            const target = clamp(this.sum(comps), 0, 100);
            s.drivers[d.target] = { target, components: comps };
            const cur = Number(ctx.conditions.resolve(d.target)) || 0;
            ctx.effects.add(d.target, d.speed * (target - cur), 'politics:dynamics', d.label);
        }
    }

    pcIncomePreview(): number {
        const c = this.ctx.state.country;
        const p = this.ctx.scenario.meta.politics;
        return Math.max(1, p.pcBase + Math.floor(c.legitimacy / 25) + (c.parliamentSupport >= 50 ? 1 : 0) + (c.stability >= 60 ? 1 : 0) - (c.stability < 25 ? 1 : 0));
    }

    /** 按选民（人口占比）支持度推算的执政联盟席位 */
    impliedParliament(): number {
        const d = this.ctx.country.derived();
        return clamp(50 + 1.3 * (d.popularSupport - 50), 5, 95);
    }

    holdElection(bias: number, source: string): void {
        const ctx = this.ctx;
        const noise = ctx.rng.range(-3, 3);
        const result = clamp(this.impliedParliament() + bias + noise, 5, 95);
        ctx.effects.set('state.parliamentSupport', result, source, '国会选举结果');
        ctx.effects.add('state.democraticNorms', 2, source, '如期举行自由选举');
        ctx.effects.add('flag.elections', 1, source, '选举');
    }
}
