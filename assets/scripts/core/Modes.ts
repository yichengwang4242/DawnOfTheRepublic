/**
 * 游戏模式：同一剧本的不同长度（例如试玩用的 18 个月短局与完整的五年）。
 * 模式写在 scenario.json 的 modes 中；每个模式有自己的回合数、结局标题，
 * 并可按结局 id 覆盖结局的准入条件、评分因素与文字（短局里指标来不及积累，门槛需要放低）。
 */
import type { EndingDef, GameModeDef, Scenario } from './types';

/** 剧本的全部模式；旧剧本没有 modes 时，按 meta.maxTurns 生成一个“完整”模式 */
export function scenarioModes(sc: Scenario): GameModeDef[] {
    const m = sc.meta;
    if (m.modes && m.modes.length > 0) return m.modes;
    return [{ id: 'full', name: '完整', label: `完整 · ${m.maxTurns} 个月`, maxTurns: m.maxTurns, endTitle: '执政期满' }];
}

/** 新游戏默认使用的模式 */
export function defaultModeId(sc: Scenario): string {
    const list = scenarioModes(sc);
    const d = sc.meta.defaultMode;
    return d && list.some(x => x.id === d) ? d : list[0].id;
}

/**
 * 按 id 查找模式。找不到（包括旧存档没有记录模式）时，
 * 视为剧本的完整长度：旧存档都是按 meta.maxTurns 开始的。
 */
export function findMode(sc: Scenario, id: string | undefined): GameModeDef {
    const list = scenarioModes(sc);
    if (id) {
        for (const x of list) if (x.id === id) return x;
    }
    for (const x of list) if (x.maxTurns === sc.meta.maxTurns) return x;
    return list[list.length - 1];
}

const cache = new WeakMap<GameModeDef, { [id: string]: EndingDef }>();

/** 当前模式下的结局定义：剧本中的结局，叠加该模式的覆盖字段 */
export function endingForMode(sc: Scenario, mode: GameModeDef, id: string): EndingDef | undefined {
    const base = sc.endingMap[id];
    if (!base) return undefined;
    const ov = mode.endingOverrides && mode.endingOverrides[id];
    if (!ov) return base;
    let m = cache.get(mode);
    if (!m) {
        m = {};
        cache.set(mode, m);
    }
    if (!m[id]) m[id] = Object.assign({}, base, ov);
    return m[id];
}
