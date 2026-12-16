/**
 * CocosScenarioSource：从 resources 包加载剧本 JSON，交给与平台无关的 ScenarioLoader 组装与校验。
 * 剧本目录：assets/resources/scenarios/<id>/{scenario,factions,policies,events,news,endings}.json
 */
import { resources, JsonAsset } from 'cc';
import { ScenarioLoader, SCENARIO_FILES, RawScenarioBundle, ScenarioIndexEntry } from '../core/ScenarioLoader';
import type { Scenario } from '../core/types';

function loadJson(path: string): Promise<any> {
    return new Promise((resolve, reject) => {
        resources.load(path, JsonAsset, (err, asset) => {
            if (err || !asset) {
                reject(err || new Error('无法加载 ' + path));
                return;
            }
            resolve(asset.json);
        });
    });
}

export class CocosScenarioSource {
    static async index(): Promise<ScenarioIndexEntry[]> {
        const data = await loadJson('scenarios/index');
        return (data.scenarios || data) as ScenarioIndexEntry[];
    }

    static async load(id: string): Promise<Scenario> {
        const raw: any = {};
        const parts = await Promise.all(SCENARIO_FILES.map(f => loadJson(`scenarios/${id}/${f}`)));
        SCENARIO_FILES.forEach((f, i) => { raw[f] = parts[i]; });
        return ScenarioLoader.build(raw as RawScenarioBundle);
    }
}
