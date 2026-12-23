import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadEnglish, loadScenario, SCENARIO_ROOT } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { SaveSystem } from '../assets/scripts/core/SaveSystem';
import { hasEnglish, localize, languageButton, setEnglish, setLocaleScenario } from '../assets/scripts/core/Locale';
import { english } from '../assets/scripts/core/English';
import index from '../assets/resources/scenarios/index.json';

/** Open a scenario the way the game does in English: its own catalog is loaded, then it becomes the current one. */
function openInEnglish(id: string) {
    if (!hasEnglish(id)) loadEnglish(id);
    setLocaleScenario(id);
}

function checkDisplay(data: unknown) {
    JSON.stringify(data, (_, value) => {
        if (typeof value === 'string' && /[一-龥]/.test(value)) {
            const result = localize(value);
            assert.doesNotMatch(result, /[一-龥]|<unk>/, value + ' → ' + result);
            assert.ok(result.trim(), value);
            assert.deepEqual(result.match(/\{[\w.]+\}/g)?.sort(), value.match(/\{[\w.]+\}/g)?.sort());
        }
        return value;
    });
}

test('English switch, date, currency and turn labels', () => {
    setEnglish(false);
    assert.equal(localize('共和国的黎明'), '共和国的黎明');
    assert.equal(languageButton(), 'English');
    setEnglish(true);
    assert.equal(localize(languageButton()), '简体中文');
    assert.equal(localize('共和国的黎明'), 'Dawn of the Republic');
    assert.equal(localize('短局 · 1919年1月 · 第 2 回合'), 'Short · Jan 1919 · Turn 2');
    assert.equal(localize('1.5亿金马克'), '150M gold marks');
    openInEnglish('france1848');
    assert.equal(localize('-240万法郎'), '-2.4M francs');
    setLocaleScenario('');
    assert.equal(localize('1.02万亿美元'), '$1.02T');
    assert.equal(localize('-35万美元'), '-$350K');
    checkDisplay(index);
});

test('English interface lines the code assembles from parts', () => {
    setEnglish(true);
    openInEnglish('france1848');
    assert.equal(localize('□ 批示公文：尚余 1 份'), '□ Review briefs: 1 left');
    assert.equal(localize('1 份'), '1 brief');
    assert.equal(localize('3 份'), '3 briefs');
    assert.equal(localize('收起完整报告 ▴'), 'Hide full report ▴');
    assert.equal(localize('农民支持度'), 'Farmers: support');
    assert.equal(localize('各阶层支持度：工人53 · 农民42'), 'Support by group: Workers 53 · Farmers 42');
    assert.equal(localize('不满　政策：国家工场'), 'Grievance: National Workshops (policy)');
    assert.equal(localize('• 以政府法令绕过国民议会 1 次'), '• Bypassed the National Assembly by government decree 1 time');
    openInEnglish('weimar1919');
    assert.equal(localize('总理府 · 1919年1月'), 'Chancellery · Jan 1919');
    assert.equal(localize('总理就职须知'), 'Notes for the New Chancellor');
    assert.equal(localize('1919年7月　协约国最后通牒 · 号召全民武装抵抗'), 'Jul 1919 · Allied Ultimatum · Call the nation to armed resistance');
    assert.equal(localize('第 12 期　·　1919年3月　·　首都　·　每份 3.5 万马克'), 'No. 12  ·  Mar 1919  ·  The Capital  ·  35K marks per copy');
    setLocaleScenario('');
});

test('English messages after enacting or refusing each policy', () => {
    setEnglish(true);
    for (const {id} of index.scenarios) {
        const scenario = loadScenario(id);
        openInEnglish(id);
        for (const policy of scenario.policies) {
            const game = GameManager.newGame(scenario, 1, 'full');
            checkDisplay(game.ctx.policies.status(policy.id).reasons.join('；'));
            game.ctx.state.country.politicalCapital = 50;
            game.ctx.state.turn = 20;
            const result = game.enactPolicy(policy.id);
            checkDisplay(result.message + '：' + result.changes.filter(c => !c.target.startsWith('flag.')).map(c => c.label + ' ' + c.text).join('，'));
        }
        for (const group of scenario.factions) checkDisplay([group.shortName + '支持 · 显示全部 ×', '赞成：' + group.shortName + '　反对：' + group.shortName]);
    }
    openInEnglish('weimar1919');
    assert.equal(localize('政治资本 -3，工人支持度 +2.8'), 'Political capital -3, Workers: support +2.8');
    assert.equal(localize('工人支持 · 显示全部 ×'), 'Supported by Workers · Show all ×');
    assert.equal(localize('赞成：工人　反对：军官'), 'In favor: Workers · Against: Officers');
    assert.equal(localize('不满'), 'Discontented');
    assert.equal(localize('每月支出 4500万金马克 · 2 个月后生效 · 至少实施 4 个月'), 'Costs 45M gold marks a month · Takes effect in 2 mo. · Minimum term: 4 mo.');
    assert.equal(localize('诉求　就业与工资　八小时工作制与工厂代表会'), 'Demands: Jobs and wages · The eight-hour day and works councils');
    assert.equal(localize('认可　政策：公共工程建设'), 'Approval: Public works (policy)');
    assert.equal(localize('每月支出 6000万金马克\n2 个月后生效'), 'Costs 60M gold marks a month\nTakes effect in 2 mo.');
    assert.equal(localize('每月节省 6000万金马克\n立即生效'), 'Saves 60M gold marks a month\nImmediate effect');
    assert.equal(localize('采纳方案：观望\n代价：政治资本 -2'), 'Decision: Undecided\nCost: Political capital -2');
    setLocaleScenario('');
});

test('each scenario keeps its own English, apart from the shared table', () => {
    setEnglish(true);
    for (const {id} of index.scenarios) {
        const file = readFileSync(join(SCENARIO_ROOT, id, 'english.json'), 'utf8');
        const entries = loadEnglish(id);
        // One entry a line, so a repeated key would show up as a missing one.
        assert.equal(Object.keys(entries).length, file.trim().split('\n').length - 2, id + ' has a repeated key');
        for (const key of Object.keys(entries)) {
            assert.equal(typeof entries[key], 'string', key);
            assert.notEqual(entries[key], english[key], id + ' repeats the shared entry ' + key);
        }
    }
    // The title page names every country before any scenario's English is loaded.
    setLocaleScenario('');
    checkDisplay(index);
    // The open scenario's wording wins, and changes with the scenario.
    openInEnglish('korea1960');
    assert.equal(localize('国会'), 'National Assembly');
    openInEnglish('mexico1911');
    assert.equal(localize('国会'), 'Congress');
    openInEnglish('korea1960');
    assert.equal(localize('国会'), 'National Assembly');
    setLocaleScenario('');
});

for (const {id} of index.scenarios) {
    test(id + ' English scenario, event variables and both campaign lengths', () => {
        const scenario = loadScenario(id);
        setEnglish(true);
        openInEnglish(id);
        checkDisplay(scenario);
        for (const mode of ['short','full']) {
            const game = GameManager.newGame(scenario, 1, mode);
            for (const event of scenario.events) checkDisplay(game.ctx.events.describe(event));
            game.debug.setBotSeed(1);
            while (game.state.phase === 'playing') game.debug.skipTurn('random');
            const save = SaveSystem.serialize(game.state);
            checkDisplay(SaveSystem.deserialize(save));
            setEnglish(false);
            assert.equal(SaveSystem.serialize(game.state), save);
            setEnglish(true);
        }
    });
}
