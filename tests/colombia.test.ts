/**
 * 哥伦比亚剧本（colombia1948）的测试：乡间暴力（慢变量及其对稳定与合法性的反馈）、开局的波哥大事件、
 * 自由党弃选的判定、短局与完整局的终局。运行：npm test
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { INDICATOR_MAP } from '../assets/scripts/core/Indicators';
import { fmtMoney } from '../assets/scripts/core/Format';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';

const co = loadScenario('colombia1948');
const fr = loadScenario('france1848');

function newGame(seed: number, mode = 'full'): GameManager {
    const gm = GameManager.newGame(co, seed, mode);
    gm.debug.setBotSeed(seed);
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

test('哥伦比亚剧本数据完整：6个派系、≥18项政策、≥45个事件、11个结局', () => {
    assert.equal(co.factions.length, 6);
    assert.ok(co.policies.length >= 18, '政策数量 ' + co.policies.length);
    assert.ok(co.events.length >= 45, '事件数量 ' + co.events.length);
    assert.equal(co.endings.length, 11);
    for (const e of co.events) {
        assert.ok(e.options.length >= 2 && e.options.length <= 4, e.id);
        assert.notEqual(e.title, e.id, e.id + ' 仍是占位');
        assert.ok(e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions), e.id + ' 缺少免费选项');
    }
    assert.equal(co.factions.reduce((a, f) => a + f.populationShare, 0), 100);
    for (const s of co.meta.scheduledEvents) {
        const e = co.eventMap[s.event];
        assert.ok(e, '定时事件不存在 ' + s.event);
        assert.equal(e.earliestTurn, s.turn, s.event + ' 的最早回合应与日程一致');
        assert.ok(e.latestTurn !== undefined && e.latestTurn <= s.turn + 1, s.event + ' 会被当作随机事件再次抽到');
        assert.ok(e.historical, s.event + ' 缺少史料注记');
    }
});

test('开局就是波哥大事件；乡间暴力按构成项变化，并压低稳定与合法性', () => {
    const gm = newGame(1);
    assert.ok(gm.state.pendingEvents.some(p => p.eventId === 'april_9'), '第 1 回合应有盖坦遇刺');
    assert.equal(INDICATOR_MAP.violence.visible, true);
    assert.equal(INDICATOR_MAP.violence.name, '乡间暴力');
    gm.debug.skipTurn('first');
    const drv = gm.state.drivers['state.violence'];
    assert.ok(drv && drv.components.length >= 6, '应有暴力的构成说明');
    const stab = gm.state.drivers['state.stability'].components.find(c => c.label === '乡间暴力');
    const leg = gm.state.drivers['state.legitimacy'].components.find(c => c.label === '乡间暴力');
    assert.ok(stab && stab.value <= 0, '稳定度应包含乡间暴力一项');
    assert.ok(leg && leg.value <= 0, '合法性应包含乡间暴力一项');
    // 暴力越高，稳定度目标越低
    const lowV = gm.ctx.politics.stabilityComponents().reduce((a, c) => a + c.value, 0);
    gm.state.country.violence += 30;
    const highV = gm.ctx.politics.stabilityComponents().reduce((a, c) => a + c.value, 0);
    assert.ok(highV < lowV - 5, `暴力 +30 应明显压低稳定度目标（${lowV.toFixed(1)} → ${highV.toFixed(1)}）`);
});

/** 在第 1 回合直接送达总统选举，按给定局势选“如期举行” */
function election(setup: (gm: GameManager) => void, option = 'hold'): GameManager {
    const gm = newGame(7, 'short');
    gm.debug.forceEvent('presidential_election_1949');
    setup(gm);
    gm.ctx.conditions.invalidate();
    const pe = gm.state.pendingEvents.find(p => p.eventId === 'presidential_election_1949')!;
    const r = gm.resolveEvent(pe.uid, option);
    assert.ok(r.ok, r.message);
    return gm;
}

test('总统选举：暴力超过门槛、支持过低或国会被关闭时自由党弃选；有保障时门槛提高', () => {
    const calm = election(gm => { gm.state.country.violence = 30; gm.state.factions.liberals.support = 45; });
    assert.equal(calm.state.flags.free_election, 1);
    assert.ok(!calm.state.flags.unopposed);

    const bloody = election(gm => { gm.state.country.violence = 50; gm.state.factions.liberals.support = 45; });
    assert.equal(bloody.state.flags.unopposed, 1);
    assert.equal(bloody.state.flags.liberal_abstention, 1);
    assert.ok(!bloody.state.flags.free_election);
    assert.equal(bloody.ctx.endings.evaluate(), 'unopposed_president');

    const guarded = election(gm => { gm.state.country.violence = 60; gm.state.flags.guarantees = 2; gm.state.factions.liberals.support = 45; });
    assert.equal(guarded.state.flags.free_election, 1, '两级保障下门槛是 65');

    const closed = election(gm => { gm.state.country.violence = 10; gm.state.flags.congress_closed = 1; gm.state.factions.liberals.support = 45; });
    assert.equal(closed.state.flags.unopposed, 1, '国会被关闭时自由党不参选');

    const angry = election(gm => { gm.state.country.violence = 10; gm.state.factions.liberals.support = 20; });
    assert.equal(angry.state.flags.unopposed, 1, '自由党人支持低于 25 时不参选');

    const postponed = election(gm => { gm.state.country.violence = 10; }, 'postpone');
    assert.equal(postponed.state.flags.election_postponed, 1);
    assert.equal(postponed.ctx.endings.evaluate(), 'siege_republic');
});

test('短局：最多 20 个月；撑到第 20 个月时总统选举必然送达，结局与选举结果一致', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    let reached = 0;
    for (let i = 0; i < 12; i++) {
        const gm = newGame(100 + i, 'short');
        let sawElection = false;
        while (gm.state.phase === 'playing') {
            if (gm.state.turn === 20 && gm.state.pendingEvents.some(p => p.eventId === 'presidential_election_1949')) sawElection = true;
            gm.debug.skipTurn(strategies[i % 3]);
        }
        const end = gm.state.ending!;
        assert.ok(end.turn <= 20, '短局超过 20 个月');
        if (end.turn === 20 && !end.early) {
            reached++;
            assert.ok(sawElection, '第 20 个月没有总统选举 seed=' + (100 + i));
            const f = gm.state.flags;
            assert.equal((f.free_election || 0) + (f.unopposed || 0) + (f.election_postponed || 0), 1, '选举只能有一种结果');
            if (f.unopposed) assert.equal(end.id, 'unopposed_president');
            if (f.election_postponed) assert.equal(end.id, 'siege_republic');
        }
    }
    assert.ok(reached > 0, '没有一局撑到总统选举');
});

test('哥伦比亚：多种策略跑完整局不出现 NaN；完整局以 1950 年 8 月交接收尾；货币单位为比索', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    for (let i = 0; i < 9; i++) {
        const gm = newGame(200 + i, 'full');
        while (gm.state.phase === 'playing') gm.debug.skipTurn(strategies[i % 3]);
        assert.deepEqual(nonFinite(gm.state), [], 'seed ' + (200 + i));
        const end = gm.state.ending!;
        assert.ok(end, '应有结局');
        if (!end.early) {
            assert.equal(end.turn, 29);
            assert.deepEqual(gm.ctx.dateOf(end.turn), { year: 1950, month: 8 });
        }
    }
    assert.ok(fmtMoney(30).endsWith('比索'));
});

test('别的剧本不显示乡间暴力，稳定度里也没有这一项；旧存档补齐暴力指标', () => {
    GameManager.newGame(co, 1, 'short');
    assert.equal(INDICATOR_MAP.violence.visible, true);
    const f = GameManager.newGame(fr, 1, 'short');
    assert.equal(INDICATOR_MAP.violence.visible, false);
    f.debug.skipTurn('first');
    assert.ok(!f.state.drivers['state.stability'].components.some(c => c.label === '乡间暴力'));
    assert.ok(!f.state.drivers['state.violence']);
    const raw = JSON.parse(f.serialize());
    delete raw.country.violence;
    const f2 = GameManager.fromSaveText(fr, JSON.stringify(raw));
    assert.equal(f2.state.country.violence, 0);
    f2.debug.skipTurn('first');
    assert.deepEqual(nonFinite(f2.state), []);
});
