/**
 * SaveSystem：本地存档。GameState 是纯 JSON 数据（包含随机数状态），
 * 因此序列化后再读档可以得到完全一致的状态，并以相同决策复现相同结果。
 * 存储介质通过 IStorage 注入：Cocos 端使用 sys.localStorage（浏览器与微信小游戏均可用），测试端使用内存。
 */
import type { GameState } from './types';

export const SAVE_VERSION = 1;

export interface IStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): boolean | void;
    removeItem(key: string): void;
}

export class MemoryStorage implements IStorage {
    private data: { [k: string]: string } = {};
    getItem(key: string): string | null { return key in this.data ? this.data[key] : null; }
    setItem(key: string, value: string): void { this.data[key] = value; }
    removeItem(key: string): void { delete this.data[key]; }
}

export interface SaveMeta { slot: string; scenarioId: string; turn: number; label: string; savedAt: number }

const PREFIX = 'dawn_republic_save_';

export class SaveSystem {
    constructor(private storage: IStorage) {}

    static serialize(state: GameState): string {
        return JSON.stringify(state);
    }

    static deserialize(text: string): GameState {
        const st = JSON.parse(text) as GameState;
        if (!st || typeof st !== 'object' || st.version === undefined) throw new Error('存档格式无效');
        if (st.version > SAVE_VERSION) throw new Error('存档版本高于当前游戏版本');
        delete (st as any)._slotMeta;
        return st;
    }

    save(slot: string, state: GameState, label: string): boolean {
        const meta: SaveMeta = { slot, scenarioId: state.scenarioId, turn: state.turn, label, savedAt: Date.now() };
        // 单键提交。容量不足时旧存档与日期保持一致。
        try {
            return this.storage.setItem(PREFIX + slot, JSON.stringify({ ...state, _slotMeta: meta })) !== false;
        } catch { return false; }
    }

    load(slot: string): GameState | null {
        const text = this.storage.getItem(PREFIX + slot);
        if (!text) return null;
        return SaveSystem.deserialize(text);
    }

    meta(slot: string): SaveMeta | null {
        try {
            const data = this.storage.getItem(PREFIX + slot);
            if (!data) return null;
            const meta = JSON.parse(data)._slotMeta;
            if (meta) return { ...meta, slot };
            const legacy = this.storage.getItem(PREFIX + slot + '_meta');
            return legacy ? JSON.parse(legacy) : null;
        } catch { return null; }
    }

    has(slot: string): boolean {
        return !!this.storage.getItem(PREFIX + slot);
    }

    /** 每个剧本各自的存档位，例如 auto_korea1960 */
    static slotFor(base: string, scenarioId: string): string {
        return base + '_' + scenarioId;
    }

    /** 旧版本只有一个不分剧本的存档位：把它搬到所属剧本的存档位（目标已有存档时不覆盖） */
    migrateLegacy(base: string): void {
        const text = this.storage.getItem(PREFIX + base);
        if (!text) return;
        try {
            const st = SaveSystem.deserialize(text);
            const target = SaveSystem.slotFor(base, st.scenarioId);
            if (!this.has(target)) {
                if (this.storage.setItem(PREFIX + target, text) === false) return;
                const meta = this.storage.getItem(PREFIX + base + '_meta');
                if (meta) {
                    const m = JSON.parse(meta) as SaveMeta;
                    m.slot = target;
                    if (this.storage.setItem(PREFIX + target + '_meta', JSON.stringify(m)) === false) return;
                }
            }
        } catch (e) {
            return;
        }
        this.remove(base);
    }

    remove(slot: string): void {
        this.storage.removeItem(PREFIX + slot);
        this.storage.removeItem(PREFIX + slot + '_meta');
    }
}
