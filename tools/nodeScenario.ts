/** Node 端加载剧本（测试与离线模拟用） */
import * as fs from 'fs';
import * as path from 'path';
import { ScenarioLoader, SCENARIO_FILES, RawScenarioBundle } from '../assets/scripts/core/ScenarioLoader';
import { registerEnglish } from '../assets/scripts/core/Locale';
import type { Scenario } from '../assets/scripts/core/types';

export const SCENARIO_ROOT = path.resolve(__dirname, '../assets/resources/scenarios');

export function loadRaw(id: string): RawScenarioBundle {
    const raw: any = {};
    for (const f of SCENARIO_FILES) {
        raw[f] = JSON.parse(fs.readFileSync(path.join(SCENARIO_ROOT, id, f + '.json'), 'utf8'));
    }
    return raw as RawScenarioBundle;
}

/** 登记某个剧本的英文（与游戏里一样，只有要显示英文时才需要） */
export function loadEnglish(id: string): Record<string, string> {
    const entries = JSON.parse(fs.readFileSync(path.join(SCENARIO_ROOT, id, 'english.json'), 'utf8'));
    registerEnglish(id, entries);
    return entries;
}

export function loadScenario(id = 'weimar1919'): Scenario {
    return ScenarioLoader.build(loadRaw(id));
}
