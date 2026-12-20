import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { loadScenario } from '../tools/nodeScenario';
import { GameManager } from '../assets/scripts/core/GameManager';
import { MemoryStorage, SaveSystem } from '../assets/scripts/core/SaveSystem';
import { scenarioModes } from '../assets/scripts/core/Modes';
import { setLayoutMode, navViews, AUTO_SLOT, MANUAL_SLOT } from '../assets/scripts/ui/ViewIds';

const ids = ['weimar1919', 'korea1960', 'france1848', 'colombia1948'];
for (const mode of ['short', 'full']) {
    test(mode + ' · 跨剧本切换、自动/手动存档与续玩', () => {
        const saves = new SaveSystem(new MemoryStorage());
        for (const id of ids) {
            const sc = loadScenario(id);
            assert.ok(scenarioModes(sc).some(m => m.id === mode));
            assert.ok(sc.policies.every(p => p.brief?.length === 2));
            const gm = GameManager.newGame(sc, 1024, mode);
            assert.ok(gm.state.pendingEvents.length);
            for (const base of [MANUAL_SLOT, AUTO_SLOT]) {
                assert.ok(saves.save(SaveSystem.slotFor(base, id), gm.state, mode));
                gm.debug.skipTurn('first');
            }
        }
        for (const id of ids.slice().reverse()) {
            const sc = loadScenario(id);
            const restore = (base: string) => GameManager.fromState(sc, saves.load(SaveSystem.slotFor(base, id))!);
            const a = restore(MANUAL_SLOT), b = restore(AUTO_SLOT);
            assert.equal(a.state.scenarioId, id);
            assert.equal(a.state.mode, mode);
            assert.equal(a.state.turn, 1);
            assert.equal(b.state.turn, 2);
            a.debug.skipTurn('first');
            // JSON 存档会将 -0 规范为 0，比较实际序列化内容。
            assert.equal(a.serialize(), b.serialize());
            b.debug.simulate(b.maxTurns, 'first');
            assert.ok(b.state.ending);
        }
    });
}
test('手机横竖屏使用相同导航', () => {
    for (const mode of ['portrait', 'landscape'] as const) {
        setLayoutMode(mode, { l: 0, r: 0, t: 0, b: 0 });
        assert.deepEqual(navViews().map(v => v.id), ['office','state','policy','faction','archive']);
    }
});
