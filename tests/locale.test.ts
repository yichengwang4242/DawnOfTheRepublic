import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { SaveSystem } from '../assets/scripts/core/SaveSystem';
import { localize, languageButton, setEnglish, setLocaleScenario } from '../assets/scripts/core/Locale';
import index from '../assets/resources/scenarios/index.json';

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
    assert.equal(localize('-240万法郎'), '-2.4M francs');
    assert.equal(localize('1.02万亿美元'), '$1.02T');
    assert.equal(localize('-35万美元'), '-$350K');
    checkDisplay(index);
});

test('English interface lines the code assembles from parts', () => {
    setEnglish(true);
    setLocaleScenario('france1848');
    assert.equal(localize('□ 批示公文：尚余 1 份'), '□ Review briefs: 1 left');
    assert.equal(localize('1 份'), '1 brief');
    assert.equal(localize('3 份'), '3 briefs');
    assert.equal(localize('收起完整报告 ▴'), 'Hide full report ▴');
    assert.equal(localize('农民支持度'), 'Farmers support');
    assert.equal(localize('各阶层支持度：工人53 · 农民42'), 'Support by group: Workers 53 · Farmers 42');
    assert.equal(localize('不满　政策：国家工场'), 'Grievance: Policy: National Workshops');
    assert.equal(localize('• 以政府法令绕过国民议会 1 次'), '• Bypassed the National Assembly by government decree 1 time');
    setLocaleScenario('weimar1919');
    assert.equal(localize('1919年7月　协约国最后通牒 · 号召全民武装抵抗'), 'Jul 1919 · Allied Ultimatum · Call the nation to armed resistance');
    assert.equal(localize('第 12 期　·　1919年3月　·　首都　·　每份 3.5 万马克'), 'No. 12  ·  Mar 1919  ·  The Capital  ·  35K marks per copy');
    setLocaleScenario('');
});

for (const {id} of index.scenarios) {
    test(id + ' English scenario, event variables and both campaign lengths', () => {
        const scenario = loadScenario(id);
        setEnglish(true);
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
