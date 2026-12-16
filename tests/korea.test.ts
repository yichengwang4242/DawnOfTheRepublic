/**
 * 韩国剧本（korea1960）的测试，以及多剧本切换。运行：npm test
 */
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { INDICATOR_MAP } from '../assets/scripts/core/Indicators';
import { fmtMoney } from '../assets/scripts/core/Format';
import { term } from '../assets/scripts/core/ScenarioTerms';
import type { AutoStrategy } from '../assets/scripts/core/DebugTools';
import { SaveSystem, MemoryStorage } from '../assets/scripts/core/SaveSystem';

const kr = loadScenario('korea1960');
const de = loadScenario('weimar1919');

function newGame(seed: number, mode = 'full', botSeed = seed): GameManager {
    const gm = GameManager.newGame(kr, seed, mode);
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

test('韩国剧本数据完整：6个派系、≥15项政策、≥28个事件、10个结局', () => {
    assert.equal(kr.factions.length, 6);
    assert.ok(kr.policies.length >= 15, '政策数量 ' + kr.policies.length);
    assert.ok(kr.events.length >= 28, '事件数量 ' + kr.events.length);
    assert.ok(kr.endings.length >= 10, '结局数量 ' + kr.endings.length);
    for (const e of kr.events) {
        assert.ok(e.options.length >= 2 && e.options.length <= 4, e.id);
        assert.ok(e.options.some(o => !o.pcCost && !o.fiscalCost && !o.conditions), e.id + ' 缺少免费选项');
    }
    for (const p of kr.policies) {
        assert.ok(p.summary.immediate && p.summary.ongoing && p.summary.longTerm, p.id);
    }
    assert.equal(kr.factions.reduce((a, f) => a + f.populationShare, 0), 100);
    for (const s of kr.meta.scheduledEvents) assert.ok(kr.eventMap[s.event], '定时事件不存在 ' + s.event);
});

test('切换剧本时术语、货币与指标名称随之切换，不互相污染', () => {
    GameManager.newGame(kr, 1, 'short');
    assert.equal(INDICATOR_MAP.internationalRelations.name, '对美关系');
    assert.equal(INDICATOR_MAP.foreignAid.visible, true);
    assert.equal(INDICATOR_MAP.reparations.visible, false);
    assert.equal(INDICATOR_MAP.treasury.unit, '美元');
    assert.ok(fmtMoney(30).endsWith('美元'));
    assert.equal(term('exp.reparations', '战争赔款'), '');
    GameManager.newGame(de, 1, 'short');
    assert.equal(INDICATOR_MAP.internationalRelations.name, '国际关系');
    assert.equal(INDICATOR_MAP.foreignAid.visible, false);
    assert.equal(INDICATOR_MAP.reparations.visible, true);
    assert.equal(INDICATOR_MAP.treasury.unit, '金马克');
    assert.ok(fmtMoney(900).endsWith('金马克'));
    assert.equal(term('exp.reparations', '战争赔款'), '战争赔款');
});

test('韩国：多种策略跑完整局不出现 NaN，美援计入收入', () => {
    const strategies: AutoStrategy[] = ['first', 'passive', 'random'];
    for (const st of strategies) {
        for (let seed = 1; seed <= 6; seed++) {
            const gm = newGame(seed);
            let turns = 0;
            while (gm.state.phase === 'playing' && turns < 60) {
                gm.debug.skipTurn(st);
                turns++;
                assert.deepEqual(nonFinite(gm.state), [], `${st}/${seed} 第${gm.state.turn}回合出现非有限数`);
                if (gm.state.phase === 'playing') {
                    assert.ok((gm.state.revenueBreakdown.foreignAid || 0) >= 0, '美援应计入收入明细');
                    const rev = Object.values(gm.state.revenueBreakdown).reduce((a, b) => a + b, 0);
                    assert.ok(Math.abs(rev - gm.state.country.revenue) < 1e-6, '收入明细不符');
                }
            }
            assert.equal(gm.state.phase, 'ended', `${st}/${seed} 未结束`);
            assert.ok(gm.state.ending);
            assert.equal(gm.state.stats.nanGuards, 0);
        }
    }
});

test('韩国短局：最多 18 个月；撑到最后时第 18 个月有信任表决', () => {
    let reached = 0;
    for (let seed = 1; seed <= 12; seed++) {
        const gm = newGame(seed, 'short');
        assert.equal(gm.maxTurns, 18);
        let vote = false;
        while (gm.state.phase === 'playing') {
            if (gm.state.turn === 18 && gm.state.pendingEvents.some(p => p.eventId === 'budget_confidence_vote')) vote = true;
            gm.debug.skipTurn('random');
        }
        const e = gm.state.ending!;
        assert.ok(e.turn <= 18);
        if (!e.early) {
            reached++;
            assert.ok(vote, `种子 ${seed}：撑到第 18 个月时应有信任表决`);
        }
    }
    assert.ok(reached > 0, '至少有一局应撑到最后');
});

test('存档按剧本分开：旧版不分剧本的存档会搬到所属剧本，且不覆盖已有存档', () => {
    const weimar = loadScenario('weimar1919');
    const sys = new SaveSystem(new MemoryStorage());
    const w = GameManager.newGame(weimar, 3);
    sys.save('auto', w.state, '旧自动存档');
    sys.migrateLegacy('auto');
    assert.equal(sys.has('auto'), false);
    const moved = sys.meta(SaveSystem.slotFor('auto', 'weimar1919'));
    assert.ok(moved);
    assert.equal(moved!.slot, 'auto_weimar1919');
    assert.equal(sys.load('auto_weimar1919')!.scenarioId, 'weimar1919');
    assert.equal(sys.has(SaveSystem.slotFor('auto', 'korea1960')), false);

    const k = GameManager.newGame(loadScenario('korea1960'), 3);
    sys.save(SaveSystem.slotFor('auto', 'korea1960'), k.state, '韩国');
    sys.save('auto', k.state, '另一份旧存档');
    sys.migrateLegacy('auto');
    assert.equal(sys.meta('auto_korea1960')!.label, '韩国');
    assert.equal(sys.load('auto_weimar1919')!.scenarioId, 'weimar1919');
});
