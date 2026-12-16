import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadScenario, SCENARIO_ROOT } from './nodeScenario';
import { ScenarioIndexEntry } from '../assets/scripts/core/ScenarioLoader';

const entries: ScenarioIndexEntry[] = JSON.parse(readFileSync(join(SCENARIO_ROOT, 'index.json'), 'utf8')).scenarios;
const ids = process.argv.slice(2);
if (!entries.length || new Set(entries.map(e => e.id)).size !== entries.length) throw Error('剧本目录为空或有重复编号');
for (const id of ids.length ? ids : entries.map(e => e.id)) {
    if (!entries.some(e => e.id === id)) throw Error('未登记的剧本 ' + id);
    const sc = loadScenario(id);
    if (sc.meta.id !== id) throw Error('剧本目录与内容不符 ' + id);
    console.log(`[通过] ${id}：派系 ${sc.factions.length}、政策 ${sc.policies.length}、事件 ${sc.events.length}、结局 ${sc.endings.length}`);
}
