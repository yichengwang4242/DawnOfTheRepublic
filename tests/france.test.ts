/**
 * 法国剧本（france1848）的测试：开局政策、慢变量（路易-拿破仑的声望）、强制日程与短局总统选举。运行：npm test
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { INDICATOR_MAP } from '../assets/scripts/core/Indicators';
import { fmtMoney } from '../assets/scripts/core/Format';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';

const fr = loadScenario('france1848');
const kr = loadScenario('korea1960');

function newGame(seed: number, mode = 'full', botSeed = seed): GameManager {
    const gm = GameManager.newGame(fr, seed, mode);
    gm.debug.setBotSeed(botSeed);
    return gm;
}

function nonFinite(obj: any, path = 'state', out: string[] = []): string[] {
    if (typeof obj === 'number') {
        if (!isFinite(obj)) out.push(path + '=' + obj);
    } else if (Array.isArray(obj)) {
        obj.forEach((v, i) => nonFinite(v, path + '[' + i + ']', out));
    } else if (obj && typeof obj === 'object') {
        for (const k of Object.keys(obj)) nonFinite(obj[k], path + '.' + k, out);
    }
    return out;
}

test('法国剧本数据完整：6个派系、≥20项政策、≥50个事件、12个结局', () => {
    assert.equal(fr.factions.length, 6);
    assert.ok(fr.policies.length >= 20, '政策数量 ' + fr.policies.length);
    assert.ok(fr.events.length >= 50, '事件数量 ' + fr.events.length);
    assert.equal(fr.endings.length, 12);
    for (const e of fr.events) {
        assert.ok(e.options.length >= 2 && e.options.length <= 4, e.id);
        assert.ok(e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions), e.id + ' 缺少免费选项');
        assert.ok(!/待写/.test(JSON.stringify(e)), e.id + ' 仍是占位');
    }
    for (const p of fr.policies) {
        assert.ok(p.summary.immediate && p.summary.ongoing && p.summary.longTerm, p.id);
        assert.ok(!/待写/.test(JSON.stringify(p)), p.id + ' 仍是占位');
    }
    assert.equal(fr.factions.reduce((a, f) => a + f.populationShare, 0), 100);
    for (const s of fr.meta.scheduledEvents) assert.ok(fr.eventMap[s.event], '定时事件不存在 ' + s.event);
});

test('国家工场开局即在实施，不收推行费用；可以撤销', () => {
    const gm = newGame(1);
    assert.ok(gm.state.policies['national_workshops'], '开局应已有国家工场');
    assert.equal(gm.state.country.politicalCapital, fr.meta.initialState.politicalCapital);
    assert.equal(gm.state.country.treasury, fr.meta.initialState.treasury);
    assert.equal(gm.state.stats.policiesEnacted, 0);
    // 撤销至少要等最短实施期满
    while (gm.state.phase === 'playing' && !gm.ctx.policies.status('national_workshops').canRevoke && gm.state.turn < 4) gm.debug.skipTurn('first');
    if (gm.state.phase === 'playing' && gm.state.policies['national_workshops']) {
        gm.state.country.politicalCapital = 10;
        const r = gm.revokePolicy('national_workshops');
        assert.ok(r.ok, r.message);
        assert.equal(gm.state.flags['workshops_closed'], 1);
    }
});

test('路易-拿破仑的声望：回国之前不动；回国后按构成项靠拢目标，并写入解释', () => {
    const gm = newGame(2);
    const c = gm.state.country;
    assert.equal(c.challenger, fr.meta.initialState.challenger);
    assert.equal(INDICATOR_MAP.challenger.visible, true);
    assert.equal(INDICATOR_MAP.challenger.name, '路易-拿破仑的声望');
    gm.debug.skipTurn('first');
    if (!gm.state.flags['prince_return']) assert.equal(c.challenger, fr.meta.initialState.challenger);
    gm.state.flags['prince_return'] = 1;
    const before = c.challenger;
    gm.debug.skipTurn('first');
    const drv = gm.state.drivers['state.challenger'];
    assert.ok(drv, '应有构成说明');
    assert.ok(drv.components.length >= 5);
    assert.ok(drv.target >= 0 && drv.target <= 100);
    assert.notEqual(c.challenger, before);
    assert.ok(Math.sign(c.challenger - before) === Math.sign(drv.target - before) || Math.abs(drv.target - before) < 1);
});

test('短局：最多 10 个月；撑到第 10 个月时总统选举必然送达', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    let reached = 0;
    for (let i = 0; i < 18; i++) {
        const gm = newGame(100 + i, 'short');
        const st = strategies[i % strategies.length];
        let sawElection = false;
        while (gm.state.phase === 'playing') {
            if (gm.state.turn === 10 && gm.state.pendingEvents.some(p => p.eventId === 'presidential_election_1848')) sawElection = true;
            gm.debug.skipTurn(st);
        }
        assert.ok(gm.state.ending!.turn <= 10, '短局超过 10 个月');
        if (gm.state.ending!.turn === 10 && !gm.state.ending!.early) {
            reached++;
            assert.ok(sawElection, '第 10 个月没有总统选举 seed=' + (100 + i));
        }
    }
    assert.ok(reached > 0, '没有一局撑到总统选举');
});

test('法国：多种策略跑完整局不出现 NaN；货币单位为法郎', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    for (let i = 0; i < 9; i++) {
        const gm = newGame(200 + i, 'full');
        while (gm.state.phase === 'playing') gm.debug.skipTurn(strategies[i % 3]);
        const bad = nonFinite(gm.state);
        assert.deepEqual(bad, [], 'seed ' + (200 + i));
        assert.ok(gm.state.ending, '应有结局');
    }
    assert.ok(fmtMoney(30).endsWith('法郎'));
});

test('切换剧本时，挑战者指标与重要指标栏不串到别的剧本', () => {
    GameManager.newGame(fr, 1, 'short');
    assert.equal(INDICATOR_MAP.challenger.visible, true);
    assert.equal(INDICATOR_MAP.internationalRelations.name, '列强关系');
    const k = GameManager.newGame(kr, 1, 'short');
    assert.equal(INDICATOR_MAP.challenger.visible, false);
    assert.equal(INDICATOR_MAP.internationalRelations.name, '对美关系');
    assert.equal(k.state.country.challenger, 0);
    assert.equal(k.scenario.meta.sidePanel, undefined);
    assert.ok(!k.state.drivers['state.challenger']);
    // 旧存档没有 challenger 字段：读档时补成默认值，不出现 undefined / NaN
    const raw = JSON.parse(k.serialize());
    delete raw.country.challenger;
    const k2 = GameManager.fromSaveText(kr, JSON.stringify(raw));
    assert.equal(k2.state.country.challenger, 0);
    k2.debug.skipTurn('first');
    assert.deepEqual(nonFinite(k2.state), []);
});
