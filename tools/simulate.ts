/**
 * 离线批量模拟：用于平衡调整。
 * 用法：npm run simulate -- [局数=40] [策略=random|first|passive|planned] [起始种子=1] [模式=剧本默认，如 short|full]
 */
import { loadScenario } from './nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';

const n = Number(process.argv[2] || 40);
const strategyArg = process.argv[3] || 'random';
const strategy = (strategyArg === 'planned' ? 'first' : strategyArg) as AutoStrategy;
/** 'planned'：模拟一个积极施政的玩家，按优先级推行一组政策 */
const PLANS: { [scenario: string]: string[] } = {
    weimar1919: ['unemployment_relief', 'income_tax_up', 'diplomatic_negotiation', 'labor_protection', 'industry_support', 'public_works', 'food_price_control', 'austerity'],
    korea1960: (process.env.PLAN || 'army_purge,national_construction,farm_debt_relief,tax_administration,five_year_plan,police_reform,export_promotion').split(','),
    france1848: (process.env.PLAN || 'discount_banks,salt_tax_cut,labor_commission,land_credit,railway_works,army_republicanization,drink_tax_abolition').split(','),
    colombia1948: (process.env.PLAN || 'peace_committees,parity_appointments,police_reform,bogota_reconstruction,caja_agraria,land_titles,refugee_relief').split(','),
    mexico1911: (process.env.PLAN || 'veterans_settlement,agrarian_commission,rurales_veterans,labor_office,army_rotation,claims_commission,land_tax_survey').split(','),
};
function planned(gm: GameManager): void {
    for (const id of PLANS[gm.scenario.meta.id] || []) {
        if (!gm.scenario.policyMap[id]) continue;
        if (gm.ctx.policies.status(id).canEnact) gm.enactPolicy(id);
    }
    if (gm.state.country.inflation > 6 && gm.state.policies['public_works'] && gm.ctx.policies.status('public_works').canRevoke) gm.revokePolicy('public_works');
}
const seed0 = Number(process.argv[4] || 1);
const sc = loadScenario(process.env.SCENARIO || 'weimar1919');
const mode = process.argv[5] || sc.meta.defaultMode;
const endings: { [k: string]: number } = {};
const lengths: number[] = [];
const verbose = n === 1;
for (let i = 0; i < n; i++) {
    const gm = GameManager.newGame(sc, seed0 + i, mode);
    gm.debug.setBotSeed(seed0 + i);
    while (gm.state.phase === 'playing') {
        if (strategyArg === 'planned') planned(gm);
        gm.debug.skipTurn(strategy);
        if (verbose) {
            const c = gm.state.country;
            const d = gm.ctx.country.derived();
            const f = gm.state.factions;
            console.log(`T${String(gm.state.turn).padStart(2)} 国库${c.treasury.toFixed(0).padStart(6)} 收${c.revenue.toFixed(0)} 支${c.expenditure.toFixed(0)} 债${c.debt.toFixed(0)} Y${c.industrialOutput.toFixed(1)}/${c.potentialOutput.toFixed(1)} u${c.unemployment.toFixed(1)} π${c.inflation.toFixed(2)} πe${c.expectedInflation.toFixed(2)} m${c.realMoney.toFixed(0)} cred${c.currencyCredibility.toFixed(0)} rw${d.realWage.toFixed(0)} food${c.foodSupply.toFixed(0)} strk${c.strikeIntensity.toFixed(0)} stab${c.stability.toFixed(0)} leg${c.legitimacy.toFixed(0)} adm${c.adminCapacity.toFixed(0)} intl${c.internationalRelations.toFixed(0)} parl${c.parliamentSupport.toFixed(0)} dem${c.democraticNorms.toFixed(0)} pc${c.politicalCapital} coup${d.coupRisk.toFixed(0)}${c.challenger ? ' ch' + c.challenger.toFixed(0) : ''}${c.violence ? ' vio' + c.violence.toFixed(0) : ''}${c.conspiracy ? ' plot' + c.conspiracy.toFixed(0) : ''} | ` +
                Object.keys(f).map(k => k.slice(0, 3) + f[k].support.toFixed(0) + '/' + f[k].radicalism.toFixed(0)).join(' ') +
                ' | ev:' + gm.state.history[gm.state.history.length - 1].decisions.map(x => x.eventId + ':' + x.optionId).join(','));
        }
    }
    const e = gm.state.ending!;
    endings[e.name] = (endings[e.name] || 0) + 1;
    lengths.push(e.turn);
    if (verbose) console.log('结局:', e.name, e.early ? '(提前)' : '', JSON.stringify(e.scores.slice(0, 4)));
}
console.log(`模式=${mode} 策略=${strategyArg} 局数=${n} 平均回合=${(lengths.reduce((a, b) => a + b, 0) / n).toFixed(1)}`);
for (const k of Object.keys(endings).sort((a, b) => endings[b] - endings[a])) console.log(`  ${k}: ${endings[k]}`);
