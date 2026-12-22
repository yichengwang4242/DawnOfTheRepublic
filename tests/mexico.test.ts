/**
 * 墨西哥剧本（mexico1911）的测试：两条慢变量（各地叛乱、旧势力密谋）及其反馈、首都兵变的判定、
 * 短局与完整局的终局。运行：npm test
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { INDICATOR_MAP } from '../assets/scripts/core/Indicators';
import { fmtMoney } from '../assets/scripts/core/Format';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';

const mx = loadScenario('mexico1911');
const fr = loadScenario('france1848');

function newGame(seed: number, mode = 'full'): GameManager {
    const gm = GameManager.newGame(mx, seed, mode);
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

test('墨西哥剧本数据完整：6个派系、≥20项政策、≥60个事件、14个结局', () => {
    assert.equal(mx.factions.length, 6);
    assert.ok(mx.policies.length >= 20, '政策数量 ' + mx.policies.length);
    assert.ok(mx.events.length >= 60, '事件数量 ' + mx.events.length);
    assert.equal(mx.endings.length, 14);
    for (const e of mx.events) {
        assert.ok(e.options.length >= 2 && e.options.length <= 4, e.id);
        assert.notEqual(e.title, e.id, e.id + ' 仍是占位');
        assert.ok(e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions), e.id + ' 缺少免费选项');
    }
    assert.equal(mx.factions.reduce((a, f) => a + f.populationShare, 0), 100);
    for (const s of mx.meta.scheduledEvents) {
        const e = mx.eventMap[s.event];
        assert.ok(e, '定时事件不存在 ' + s.event);
        assert.equal(e.earliestTurn, s.turn, s.event + ' 的最早回合应与日程一致');
        assert.ok(e.latestTurn !== undefined && e.latestTurn <= s.turn + 1, s.event + ' 会被当作随机事件再次抽到');
        assert.ok(e.historical, s.event + ' 缺少史料注记');
    }
});

test('开局就是两支军队的抉择；叛乱压低稳定与合法性，密谋推高政变风险', () => {
    const gm = newGame(1);
    assert.ok(gm.state.pendingEvents.some(p => p.eventId === 'two_armies'), '第 1 回合应有两支军队的抉择');
    assert.equal(INDICATOR_MAP.violence.name, '各地叛乱');
    assert.equal(INDICATOR_MAP.conspiracy.name, '旧势力密谋');
    assert.equal(INDICATOR_MAP.conspiracy.visible, true);
    gm.debug.skipTurn('first');
    assert.ok(gm.state.drivers['state.violence'].components.length >= 5, '应有叛乱的构成说明');
    assert.ok(gm.state.drivers['state.conspiracy'].components.length >= 6, '应有密谋的构成说明');
    const stab = gm.state.drivers['state.stability'].components.find(c => c.label === '各地叛乱');
    assert.ok(stab && stab.value <= 0, '稳定度应包含各地叛乱一项');

    const c = gm.state.country;
    c.violence = 20;
    const calm = gm.ctx.politics.stabilityComponents().reduce((a, x) => a + x.value, 0);
    c.violence = 60;
    const wild = gm.ctx.politics.stabilityComponents().reduce((a, x) => a + x.value, 0);
    assert.ok(wild < calm - 8, `叛乱 20 → 60 应明显压低稳定度目标（${calm.toFixed(1)} → ${wild.toFixed(1)}）`);

    c.conspiracy = 30;
    const quiet = gm.ctx.country.derived().coupRisk;
    c.conspiracy = 70;
    assert.ok(Math.abs(gm.ctx.country.derived().coupRisk - Math.min(100, quiet + 14)) < 0.01, '密谋 +40 应使政变风险 +14');
    c.conspiracy = 0;
    assert.ok(Math.abs(gm.ctx.country.derived().coupRisk - quiet) < 0.01, '密谋很低时不会反过来压低政变风险');
});

/** 在第 1 回合直接送达首都兵变，按给定局势选择一项 */
function tenDays(option: string, setup: (gm: GameManager) => void): GameManager {
    const gm = newGame(7, 'short');
    gm.debug.forceEvent('ten_days');
    setup(gm);
    gm.ctx.conditions.invalidate();
    const pe = gm.state.pendingEvents.find(p => p.eventId === 'ten_days')!;
    const r = gm.resolveEvent(pe.uid, option);
    assert.ok(r.ok, r.message);
    return gm;
}
const LOYAL = 'huerta', ANGELES = 'angeles', ARM = 'arm', LEAVE = 'leave';

test('首都兵变：密谋低于门槛时守住首都，否则指挥官倒戈；可靠驻军每级把门槛提高 8', () => {
    const cases: [string, number, number, number][] = [ // 选项、可靠驻军、门槛、误差
        [LOYAL, 0, 35, 1], [LOYAL, 2, 51, 1], [ANGELES, 0, 50, 1], [ANGELES, 1, 58, 1], [ARM, 0, 40, 1], [ARM, 2, 56, 1],
    ];
    for (const [option, guard, limit] of cases) {
        for (const over of [false, true]) {
            const gm = tenDays(option, g => {
                g.state.country.conspiracy = over ? limit + 0.5 : limit - 0.5;
                g.state.flags.loyal_garrison = guard;
                g.state.flags.angeles = 1;
                g.state.factions.veterans.support = 60;
            });
            const where = `${option} 驻军${guard} 密谋${over ? '≥' : '<'}${limit}`;
            if (over) {
                assert.equal(gm.state.phase, 'ended', where);
                assert.equal(gm.state.ending!.id, 'ten_tragic_days', where);
            } else {
                assert.equal(gm.state.phase, 'playing', where);
                assert.equal(gm.state.flags.coup_defeated, 1, where);
            }
        }
    }
    const away = tenDays(LEAVE, g => { g.state.country.conspiracy = 90; });
    assert.equal(away.state.phase, 'playing', '撤出首都不判定倒戈');
    assert.equal(away.state.flags.government_moved, 1);
    assert.equal(away.ctx.endings.evaluate(), 'government_on_rails');
});

test('短局：最多 16 个月；撑到第 16 个月时首都兵变必然送达，结局与兵变结果一致', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    let reached = 0;
    for (let i = 0; i < 12; i++) {
        const gm = newGame(100 + i, 'short');
        let saw = false;
        while (gm.state.phase === 'playing') {
            if (gm.state.turn === 16 && gm.state.pendingEvents.some(p => p.eventId === 'ten_days')) saw = true;
            gm.debug.skipTurn(strategies[i % 3]);
        }
        const end = gm.state.ending!;
        assert.ok(end.turn <= 16, '短局超过 16 个月');
        if (end.turn === 16) {
            reached++;
            assert.ok(saw, '第 16 个月没有首都兵变 seed=' + (100 + i));
            const f = gm.state.flags;
            if (end.id === 'ten_tragic_days') assert.ok(!f.coup_defeated && !f.government_moved);
            else if (!end.early) assert.equal((f.coup_defeated || 0) + (f.government_moved || 0), 1, '首都不是守住了就是撤出了');
            if (f.government_moved) assert.equal(end.id, 'government_on_rails');
        }
    }
    assert.ok(reached > 0, '没有一局撑到首都兵变');
});

test('墨西哥：多种策略跑完整局不出现 NaN；完整局以 1916 年 11 月交接收尾；货币单位为比索', () => {
    const strategies: AutoStrategy[] = ['first', 'random', 'passive'];
    for (let i = 0; i < 12; i++) {
        const gm = newGame(200 + i, 'full');
        while (gm.state.phase === 'playing') gm.debug.skipTurn(strategies[i % 3]);
        assert.deepEqual(nonFinite(gm.state), [], 'seed ' + (200 + i));
        const end = gm.state.ending!;
        assert.ok(end, '应有结局');
        if (!end.early) {
            assert.equal(end.turn, 61);
            assert.deepEqual(gm.ctx.dateOf(end.turn), { year: 1916, month: 11 });
            assert.ok(end.id !== 'ten_tragic_days');
        }
    }
    assert.ok(fmtMoney(3).endsWith('比索'));
});

test('别的剧本不显示旧势力密谋；没有这项数据的旧存档自动补齐', () => {
    GameManager.newGame(mx, 1, 'short');
    assert.equal(INDICATOR_MAP.conspiracy.visible, true);
    const f = GameManager.newGame(fr, 1, 'short');
    assert.equal(INDICATOR_MAP.conspiracy.visible, false);
    f.debug.skipTurn('first');
    assert.ok(!f.state.drivers['state.conspiracy']);
    const risk = f.ctx.country.derived().coupRisk;
    const raw = JSON.parse(f.serialize());
    delete raw.country.conspiracy;
    const f2 = GameManager.fromSaveText(fr, JSON.stringify(raw));
    assert.equal(f2.state.country.conspiracy, 0);
    assert.equal(f2.ctx.country.derived().coupRisk, risk);
    f2.debug.skipTurn('first');
    assert.deepEqual(nonFinite(f2.state), []);
});
