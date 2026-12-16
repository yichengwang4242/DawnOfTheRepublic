/**
 * CocosStorage：基于 sys.localStorage 的存档介质。
 * 桌面浏览器、移动浏览器与微信小游戏（引擎已适配为 wx.setStorageSync）均可使用。
 */
import { sys } from 'cc';
import type { IStorage } from '../core/SaveSystem';

export class CocosStorage implements IStorage {
    getItem(key: string): string | null {
        try {
            const v = sys.localStorage.getItem(key);
            return v === undefined || v === '' ? null : v;
        } catch (e) {
            console.warn('[存档] 读取失败', e);
            return null;
        }
    }

    setItem(key: string, value: string): boolean {
        try {
            sys.localStorage.setItem(key, value);
            return true;
        } catch (e) {
            console.warn('[存档] 写入失败（存储空间不足？）', e);
            return false;
        }
    }

    removeItem(key: string): void {
        try {
            sys.localStorage.removeItem(key);
        } catch (e) {
            console.warn('[存档] 删除失败', e);
        }
    }
}
