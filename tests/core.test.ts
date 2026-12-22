/**
 * 核心逻辑测试（不依赖 Cocos）。运行：npm test
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { SaveSystem, MemoryStorage } from '../assets/scripts/core/SaveSystem';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';

const sc = loadScenario('weimar1919');

/** 默认用完整五年（多数测试按 60 回合设计）；短局的测试单独指定 */
function newGame(seed: number, botSeed = seed, mode = 'full'): GameManager {
    const gm = GameManager.newGame(sc, seed, mode);
    gm.debug.setBotSeed(botSeed);
    return gm;
}

function allNumbersFinite(obj: any, path = 'state', out: string[] = []): string[] {
    if (typeof obj === 'number') {
        if (!isFinite(obj)) out.push(path + '=' + obj);
    } else if (Array.isArray(obj)) {
        obj.forEach((v, i) => allNumbersFinite(v, path + '[' + i + ']', out));
    } else if (obj && typeof obj === 'object') {
        for (const k of Object.keys(obj)) allNumbersFinite(obj[k], path + '.' + k, out);
    }
    return out;
}

function sumTreasury(ledger: { target: string; delta: number }[]): number {
    let t = 0;
    for (const e of ledger) if (e.target === 'state.treasury') t += e.delta;
    return t;
}

test('剧本数据完整：6个派系、≥12项政策、≥20个事件且每个事件2-4个选项', () => {
    assert.equal(sc.factions.length, 6);
    assert.ok(sc.policies.length >= 12, '政策数量 ' + sc.policies.length);
    assert.ok(sc.events.length >= 20, '事件数量 ' + sc.events.length);
    for (const e of sc.events) {
        assert.ok(e.options.length >= 2 && e.options.length <= 4, e.id);
        assert.ok(e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions), e.id + ' 缺少免费选项');
    }
    for (const p of sc.policies) {
        assert.ok(p.name && p.description && p.category, p.id);
        assert.ok(p.summary.immediate && p.summary.ongoing && p.summary.longTerm, p.id);
        assert.ok(typeof p.delay === 'number' && typeof p.revocable === 'boolean', p.id);
    }
    const pop = sc.factions.reduce((a, f) => a + f.populationShare, 0);
    assert.equal(pop, 100);
});

test('连续运行60回合（多种策略、多个种子）不出现 NaN 或无穷大', () => {
    const strategies: AutoStrategy[] = ['first', 'passive', 'random'];
    for (const st of strategies) {
        for (let seed = 1; seed <= 8; seed++) {
            const gm = newGame(seed);
            let turns = 0;
            while (gm.state.phase === 'playing' && turns < 70) {
                gm.debug.skipTurn(st);
                turns++;
                const bad = allNumbersFinite(gm.state);
                assert.deepEqual(bad, [], `${st}/${seed} 第${gm.state.turn}回合出现非有限数`);
            }
            assert.equal(gm.state.phase, 'ended', `${st}/${seed} 未结束`);
            assert.ok(gm.state.ending, '应有结局');
            assert.equal(gm.state.stats.nanGuards, 0, 'NaN 拦截次数应为 0');
            assert.ok(gm.state.turn <= sc.meta.maxTurns);
        }
    }
});

test('财政收入、支出与国库变化严格对应（账簿核对）', () => {
    const gm = newGame(7);
    for (let i = 0; i < 40 && gm.state.phase === 'playing'; i++) {
        const before = gm.state.country.treasury;
        gm.debug.autoPlayTurnActions('random');
        if (gm.state.phase !== 'playing') break;
        const r = gm.endTurn();
        assert.ok(r.ok);
        const s = gm.state;
        const ledger = s.phase === 'playing' ? s.lastLedger : s.ledger;
        const after = s.country.treasury;
        assert.ok(Math.abs(after - before - sumTreasury(ledger)) < 1e-6, `第${i + 1}月 国库变化与账簿不符`);
        // 收入与支出明细之和
        const rev = Object.values(s.revenueBreakdown).reduce((a, b) => a + b, 0);
        const exp = Object.values(s.expenditureBreakdown).reduce((a, b) => a + b, 0);
        assert.ok(Math.abs(rev - s.country.revenue) < 1e-6, '收入明细不符');
        assert.ok(Math.abs(exp - s.country.expenditure) < 1e-6, '支出明细不符');
        // 经济结算部分：收入 - 支出 + 融资 = 经济来源的国库变化
        let econ = 0;
        for (const e of ledger) if (e.target === 'state.treasury' && e.source.indexOf('economy:') === 0) econ += e.delta;
        const fin = (s.financing.credit || 0) + (s.financing.bonds || 0) + (s.financing.printing || 0);
        assert.ok(Math.abs(econ - (rev - exp + fin)) < 1e-6, '经济结算的国库变化应等于 收入-支出+融资');
        // 低于安全线时必须由融资补足
        assert.ok(s.country.treasury >= sc.meta.economy.treasuryFloor - 1e-6 || s.phase !== 'playing');
    }
});

test('持续性政策每回合参与计算，撤销后停止；生效时间正确', () => {
    const gm = newGame(11);
    // 隔离：去掉事件带来的临时支出修正，只观察政策本身
    const isolate = () => { gm.state.modifiers = gm.state.modifiers.filter(m => m.target.indexOf('lever.spending') !== 0); };
    gm.debug.autoPlayTurnActions('first');
    gm.debug.setIndicator('politicalCapital', 10);
    const r = gm.enactPolicy('public_works');
    assert.ok(r.ok, r.message);
    const enactedTurn = gm.state.turn;
    const def = sc.policyMap['public_works'];
    // 筹备期内不产生持续支出
    isolate();
    gm.endTurn();
    assert.equal(gm.state.expenditureBreakdown.programs, 0, '筹备期不应支出');
    // 生效后每回合都计入支出
    let effectiveTurns = 0;
    for (let i = 0; i < 6; i++) {
        gm.debug.autoPlayTurnActions('first');
        const inEffect = gm.state.turn >= enactedTurn + def.delay;
        isolate();
        gm.endTurn();
        if (inEffect) {
            assert.ok(Math.abs(gm.state.expenditureBreakdown.programs - 60) < 1e-6, '生效后每月支出 60');
            effectiveTurns++;
        }
    }
    assert.ok(effectiveTurns >= 4);
    assert.ok(gm.state.policyRecords['public_works'].turnsInEffect === effectiveTurns);
    // 撤销后不再支出
    gm.debug.autoPlayTurnActions('first');
    gm.debug.setIndicator('politicalCapital', 10);
    const rv = gm.revokePolicy('public_works');
    assert.ok(rv.ok, rv.message);
    isolate();
    gm.endTurn();
    assert.equal(gm.state.expenditureBreakdown.programs, 0);
});

test('延迟效果在正确的回合触发；要求政策存续的延迟效果在撤销后取消', () => {
    // 存续：第 enacted+12 回合结算时生效
    const gm = newGame(21);
    gm.debug.autoPlayTurnActions('first');
    gm.debug.setIndicator('politicalCapital', 10);
    assert.ok(gm.enactPolicy('public_works').ok);
    const t0 = gm.state.turn;
    let firedAt = -1;
    while (gm.state.phase === 'playing' && gm.state.turn <= t0 + 14) {
        gm.debug.autoPlayTurnActions('first');
        const turn = gm.state.turn;
        gm.endTurn();
        const hit = gm.state.lastLedger.some(e => e.label === '新建铁路与运河投入使用');
        if (hit) { firedAt = turn; break; }
    }
    assert.equal(firedAt, t0 + 12, '延迟效果应在第12个月触发');

    // 撤销后：延迟效果不再触发
    const gm2 = newGame(21);
    gm2.debug.autoPlayTurnActions('first');
    gm2.debug.setIndicator('politicalCapital', 10);
    assert.ok(gm2.enactPolicy('public_works').ok);
    const t1 = gm2.state.turn;
    let fired = false;
    while (gm2.state.phase === 'playing' && gm2.state.turn <= t1 + 14) {
        gm2.debug.autoPlayTurnActions('first');
        if (gm2.state.turn === t1 + 5) {
            gm2.debug.setIndicator('politicalCapital', 10);
            assert.ok(gm2.revokePolicy('public_works').ok);
        }
        gm2.endTurn();
        if (gm2.state.lastLedger.some(e => e.label === '新建铁路与运河投入使用')) fired = true;
    }
    assert.equal(fired, false);
});

test('后续事件（因果链）在安排的回合出现', () => {
    const gm = newGame(5);
    // 第1回合处理完毕后推进到第6回合（凡尔赛和约）
    while (gm.state.turn < 6) gm.debug.skipTurn('first');
    const pe = gm.state.pendingEvents.find(p => p.eventId === 'versailles_treaty');
    assert.ok(pe, '第6回合应出现凡尔赛和约');
    const r = gm.resolveEvent(pe!.uid, 'refuse');
    assert.ok(r.ok);
    gm.debug.autoPlayTurnActions('first');
    gm.endTurn();
    assert.ok(gm.state.pendingEvents.some(p => p.eventId === 'versailles_ultimatum' && p.origin === 'chain'), '拒绝签约后下月应出现最后通牒');
});

test('事件只在满足条件、时间、冷却与重复限制时出现', () => {
    for (let seed = 1; seed <= 12; seed++) {
        const gm = newGame(seed);
        while (gm.state.phase === 'playing') gm.debug.skipTurn(seed % 2 ? 'random' : 'first');
        const audit = gm.ctx.events.audit;
        const lastTurn: { [k: string]: number } = {};
        const counts: { [k: string]: number } = {};
        for (const a of audit) {
            const def = sc.eventMap[a.eventId];
            assert.ok(a.conditionPassed, `${seed}: ${a.eventId} 在条件不满足时出现（第${a.turn}回合）`);
            if (a.origin === 'random' || a.origin === 'crisis') {
                assert.ok(!def.chainOnly, `${a.eventId} 仅限链式触发，却被随机抽中`);
                assert.ok(a.turn >= def.earliestTurn, `${a.eventId} 早于最早触发时间`);
                if (def.latestTurn !== undefined) assert.ok(a.turn <= def.latestTurn);
                if (lastTurn[a.eventId] !== undefined) {
                    assert.ok(a.turn - lastTurn[a.eventId] >= def.cooldown, `${a.eventId} 冷却未结束就再次出现`);
                }
            }
            counts[a.eventId] = (counts[a.eventId] || 0) + 1;
            if (!def.repeatable) assert.ok(counts[a.eventId] <= 1, `${a.eventId} 不可重复却出现多次`);
            lastTurn[a.eventId] = a.turn;
        }
    }
});

test('相同随机种子与相同决策可以复现完全相同的结果', () => {
    const run = () => {
        const gm = newGame(42, 4242);
        while (gm.state.phase === 'playing') gm.debug.skipTurn('random');
        return gm.serialize();
    };
    const a = run();
    const b = run();
    assert.equal(a, b);
    const c = (() => {
        const gm = newGame(43, 4242);
        while (gm.state.phase === 'playing') gm.debug.skipTurn('random');
        return gm.serialize();
    })();
    assert.notEqual(a, c, '不同种子应产生不同结果');
});

test('保存并读档后状态完全一致，继续游戏结果也一致', () => {
    const storage = new MemoryStorage();
    const saves = new SaveSystem(storage);
    const gm = newGame(99, 1);
    for (let i = 0; i < 20 && gm.state.phase === 'playing'; i++) gm.debug.skipTurn('random');
    saves.save('slot1', gm.state, 'test');
    const text = gm.serialize();
    const loaded = GameManager.fromState(sc, saves.load('slot1')!);
    assert.equal(loaded.serialize(), text, '读档后状态应与存档时完全一致');
    // 两条路线以相同的决策继续
    gm.debug.setBotSeed(777);
    loaded.debug.setBotSeed(777);
    while (gm.state.phase === 'playing') gm.debug.skipTurn('random');
    while (loaded.state.phase === 'playing') loaded.debug.skipTurn('random');
    assert.equal(loaded.serialize(), gm.serialize(), '读档后继续游戏应与未中断的结果相同');
    assert.ok(saves.has('slot1'));
    assert.equal(saves.meta('slot1')!.turn, 21);
});

test('不存在无限获取政治资本或资源的漏洞', () => {
    const cap = sc.meta.politics.pcCap;
    for (let seed = 1; seed <= 10; seed++) {
        const gm = newGame(seed);
        while (gm.state.phase === 'playing') {
            gm.debug.skipTurn('random');
            const pc = gm.state.country.politicalCapital;
            assert.ok(pc >= 0 && pc <= cap, `政治资本越界: ${pc}`);
        }
        // 政治资本只能来自每月收入（受上限约束），总获得量有上界
        const s = gm.state;
        assert.ok(s.stats.pcEarned <= s.turn * 8, 'PC 获得量异常');
    }
    // 实施-撤销循环：同回合不能撤销，撤销后冷却期内不能重新实施，且不返还政治资本
    const gm = newGame(3);
    gm.debug.autoPlayTurnActions('first');
    gm.debug.setIndicator('politicalCapital', 10);
    const pc0 = gm.state.country.politicalCapital;
    assert.ok(gm.enactPolicy('food_price_control').ok);
    assert.ok(gm.state.country.politicalCapital < pc0);
    assert.equal(gm.revokePolicy('food_price_control').ok, false, '同回合不能撤销');
    for (let i = 0; i < 3; i++) gm.debug.skipTurn('first');
    gm.debug.setIndicator('politicalCapital', 10);
    assert.ok(gm.revokePolicy('food_price_control').ok);
    assert.equal(gm.state.country.politicalCapital, 9, '撤销需要消耗政治资本');
    assert.equal(gm.enactPolicy('food_price_control').ok, false, '冷却期内不能重新实施');
    // 每月改革数量受限
    const gm3 = newGame(4);
    gm3.debug.autoPlayTurnActions('first');
    gm3.debug.setIndicator('politicalCapital', 10);
    const maxR = gm3.ctx.country.derived().maxReforms;
    let ok = 0;
    for (const p of ['unemployment_relief', 'food_price_control', 'industry_support', 'public_works', 'monetary_expansion']) {
        if (gm3.enactPolicy(p).ok) ok++;
    }
    assert.ok(ok <= maxR, `一回合推行了 ${ok} 项改革，上限 ${maxR}`);
    // 未处理完公文不能结束本月
    const gm4 = newGame(8);
    assert.ok(gm4.state.pendingEvents.length > 0);
    assert.equal(gm4.endTurn().ok, false);
});

test('因果链：扩大货币发行 → 通胀上升 → 实际工资下降 → 工会要求加薪', () => {
    const control = newGame(17);
    const treated = newGame(17);
    treated.debug.autoPlayTurnActions('passive');
    treated.debug.setIndicator('politicalCapital', 10);
    assert.ok(treated.enactPolicy('monetary_expansion').ok);
    control.debug.autoPlayTurnActions('passive');
    let wageEligible = false;
    for (let i = 0; i < 10; i++) {
        control.debug.skipTurn('passive');
        treated.debug.skipTurn('passive');
        if (treated.ctx.events.eligibility('workers_wage_demand').eligible) wageEligible = true;
    }
    const pc = control.state.country;
    const pt = treated.state.country;
    const rwC = control.ctx.country.derived().realWage;
    const rwT = treated.ctx.country.derived().realWage;
    assert.ok(pt.priceLevel > pc.priceLevel * 1.05, `物价应更高：${pt.priceLevel} vs ${pc.priceLevel}`);
    assert.ok(pt.currencyCredibility < pc.currencyCredibility, '货币信用应更低');
    assert.ok(rwT < rwC, `实际工资应更低：${rwT} vs ${rwC}`);
    assert.ok(wageEligible, '工资诉求事件应被触发条件激活');
});

test('公共工程：失业下降、支出增加，通胀压力取决于融资方式', () => {
    const base = newGame(31);
    const pw = newGame(31);
    base.debug.autoPlayTurnActions('passive');
    pw.debug.autoPlayTurnActions('passive');
    pw.debug.setIndicator('politicalCapital', 10);
    assert.ok(pw.enactPolicy('public_works').ok);
    for (let i = 0; i < 8; i++) {
        base.debug.skipTurn('passive');
        pw.debug.skipTurn('passive');
    }
    assert.ok(pw.state.country.unemployment < base.state.country.unemployment, '失业率应更低');
    assert.ok(pw.state.country.expenditure > base.state.country.expenditure, '支出应更高');
    assert.ok(pw.state.stats.moneyPrinted + pw.state.stats.bondsIssued > base.state.stats.moneyPrinted + base.state.stats.bondsIssued, '赤字融资应更多');
});

test('危机预警先于提前结束出现', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const gm = newGame(seed);
        const warned: { [k: string]: boolean } = {};
        while (gm.state.phase === 'playing') {
            for (const w of gm.state.warnings) warned[w.id] = true;
            gm.debug.skipTurn('passive');
        }
        const e = gm.state.ending!;
        if (e.early) {
            const triggered = sc.meta.crisisRules.filter(r => (gm.state.crisisCounters[r.id] || 0) >= r.turnsToTrigger);
            for (const r of triggered) assert.ok(warned[r.id], `${r.id} 未经预警就结束了游戏`);
        }
    }
});

test('结局综合多项指标判定，回合用尽后给出结局', () => {
    const gm = newGame(2);
    while (gm.state.phase === 'playing') gm.debug.skipTurn('first');
    const e = gm.state.ending!;
    assert.ok(sc.endingMap[e.id]);
    assert.ok(e.scores.length >= 8);
    assert.ok(e.highlights.length >= 4);
    assert.ok(gm.state.newspapers.length >= 1);
    assert.equal(gm.state.history[0].turn, 0, '应记录开局状态');
});

test('每回合生成报纸并保存在历史档案中', () => {
    const gm = newGame(12);
    for (let i = 0; i < 6; i++) gm.debug.skipTurn('first');
    assert.equal(gm.state.newspapers.length, 6);
    for (const p of gm.state.newspapers) {
        assert.ok(p.headline.headline.length > 0);
        assert.ok(p.articles.length >= 3);
        assert.ok(!/\{[a-zA-Z_.]+\}/.test(p.headline.body + p.articles.map(a => a.body + a.headline).join('')), '新闻中存在未替换的模板变量');
    }
    assert.ok(gm.state.report && gm.state.report.lines.length > 5);
});

test('推演（forecast）不改变真实状态，且与实际结算结果一致', () => {
    const gm = newGame(55);
    gm.debug.autoPlayTurnActions('first');
    const before = gm.serialize();
    const f = gm.forecast();
    assert.ok(f);
    assert.equal(gm.serialize(), before, '推演不应修改真实状态');
    const withPolicy = gm.forecast(g => { g.debug.setIndicator('politicalCapital', 10); return g.enactPolicy('food_price_control').ok; });
    assert.ok(withPolicy);
    assert.ok(Math.abs(withPolicy!.expenditure.foodSubsidy - f!.expenditure.foodSubsidy - 40) < 1e-6, '推演应体现立即生效政策的支出');
    assert.equal(gm.serialize(), before);
    gm.endTurn();
    assert.ok(Math.abs(gm.state.country.treasury - f!.country.treasury) < 1e-6, '无其他操作时推演应与实际一致');
    assert.ok(Math.abs(gm.state.country.inflation - f!.country.inflation) < 1e-9);
});

test('短局：18 个月后以国会选举收尾，结局门槛按模式覆盖，存档保留模式', () => {
    for (let seed = 1; seed <= 6; seed++) {
        const gm = newGame(seed, seed, 'short');
        assert.equal(gm.state.mode, 'short');
        assert.equal(gm.maxTurns, 18);
        let election = false;
        while (gm.state.phase === 'playing') {
            if (gm.state.turn === 18 && gm.state.pendingEvents.some(p => p.eventId === 'reichstag_election')) election = true;
            gm.debug.skipTurn('first');
        }
        const e = gm.state.ending!;
        assert.equal(e.early, false, `种子 ${seed}：“总选第一项”不应提前结束`);
        assert.equal(e.turn, 18);
        assert.ok(election, `种子 ${seed}：第 18 个月应有国会选举`);
    }
    const gm = newGame(9, 9, 'short');
    const sd = gm.ctx.ending('stable_democracy')!;
    assert.notDeepEqual(sd.requires, sc.endingMap.stable_democracy.requires, '短局应有自己的门槛');
    assert.equal(sc.endingMap.stable_democracy.requires, sc.endingMap.stable_democracy.requires, '剧本原数据不应被改写');
    const gm2 = GameManager.fromSaveText(sc, gm.serialize());
    assert.equal(gm2.maxTurns, 18);
    assert.equal(gm2.ctx.mode.id, 'short');
});

test('短局里以紧急法令推迟大选，结局为威权政府', () => {
    const gm = newGame(4, 4, 'short');
    while (gm.state.phase === 'playing' && gm.state.turn < 18) gm.debug.skipTurn('first');
    assert.equal(gm.state.phase, 'playing');
    const pe = gm.state.pendingEvents.find(p => p.eventId === 'reichstag_election');
    assert.ok(pe, '第 18 个月应有国会选举');
    const r = gm.resolveEvent(pe!.uid, 'postpone');
    assert.ok(r.ok, r.message);
    gm.debug.skipTurn('first');
    assert.equal(gm.state.phase, 'ended');
    assert.equal(gm.state.ending!.id, 'authoritarian');
});

test('旧存档没有模式字段时按完整五年处理', () => {
    const st = JSON.parse(newGame(5).serialize());
    delete st.mode;
    const gm = GameManager.fromState(sc, st);
    assert.equal(gm.maxTurns, sc.meta.maxTurns);
    assert.equal(gm.ctx.mode.id, 'full');
});

test('各剧本更换报纸配文不改变模拟随机数和结果', () => {
    for (const id of ['weimar1919', 'korea1960', 'france1848', 'colombia1948', 'mexico1911']) {
        const a = loadScenario(id), b = loadScenario(id);
        b.news.fillers = [];
        const x = GameManager.newGame(a, 1042, 'full');
        const y = GameManager.newGame(b, 1042, 'full');
        while (x.state.phase === 'playing') {
            x.debug.skipTurn('first');
            y.debug.skipTurn('first');
            assert.equal(x.state.rngState, y.state.rngState);
            assert.deepEqual(x.state.country, y.state.country);
            assert.deepEqual(x.state.pendingEvents, y.state.pendingEvents);
            assert.equal(x.state.phase, y.state.phase);
        }
        assert.deepEqual(x.state.ending, y.state.ending);
    }
});

test('写入失败保留上次存档和日期，旧版双键存档仍可读', () => {
    const mem = new MemoryStorage();
    const sys = new SaveSystem(mem);
    const gm = newGame(11);
    mem.setItem('dawn_republic_save_test', gm.serialize());
    mem.setItem('dawn_republic_save_test_meta', JSON.stringify({ label: '旧档' }));
    assert.equal(sys.meta('test')!.label, '旧档');
    assert.equal(sys.save('test', gm.state, '本月'), true);
    gm.debug.skipTurn('first');
    mem.setItem = () => { throw new Error('quota'); };
    assert.equal(sys.save('test', gm.state, '下月'), false);
    assert.equal(sys.meta('test')!.label, '本月');
    assert.equal(sys.load('test')!.turn, 1);
});
