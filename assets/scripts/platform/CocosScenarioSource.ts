/**
 * CocosScenarioSource：从 resources 包加载剧本 JSON，交给与平台无关的 ScenarioLoader 组装与校验。
 * 剧本目录：assets/resources/scenarios/<id>/{scenario,factions,policies,events,news,endings}.json
 * 英文文本在同一目录的 english.json，只有用英文界面打开这个剧本时才下载。
 */
import { resources, JsonAsset } from 'cc';
import { ScenarioLoader, SCENARIO_FILES, RawScenarioBundle, ScenarioIndexEntry } from '../core/ScenarioLoader';
import { hasEnglish, isEnglish, registerEnglish } from '../core/Locale';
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
        const english = isEnglish() ? CocosScenarioSource.loadEnglish(id) : null;
        const [parts] = await Promise.all([Promise.all(SCENARIO_FILES.map(f => loadJson(`scenarios/${id}/${f}`))), english]);
        // 加载途中玩家可能切到了英文
        if (isEnglish()) await CocosScenarioSource.loadEnglish(id);
        SCENARIO_FILES.forEach((f, i) => { raw[f] = parts[i]; });
        return ScenarioLoader.build(raw as RawScenarioBundle);
    }

    /** 加载并登记某个剧本的英文；已登记过就不再下载 */
    static async loadEnglish(id: string): Promise<void> {
        if (!hasEnglish(id)) registerEnglish(id, await loadJson(`scenarios/${id}/english`));
    }
}
