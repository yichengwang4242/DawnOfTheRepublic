/**
 * 可设置种子的随机数服务（mulberry32）。
 * 随机状态直接保存在 holder.rngState 中，因此存档后读档可以完全复现后续结果。
 * 游戏中所有随机性必须经过此服务，禁止使用 Math.random。
 */
export interface RngHolder { rngState: number }

export class RandomService {
    constructor(private holder: RngHolder) {}

    static seedState(seed: number): number {
        // 打散种子，避免相邻种子产生相近序列
        let h = (seed ^ 0x9e3779b9) >>> 0;
        h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
        h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
        return (h ^ (h >>> 16)) >>> 0;
    }

    /** [0, 1) */
    next(): number {
        let s = (this.holder.rngState + 0x6d2b79f5) >>> 0;
        this.holder.rngState = s;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    range(lo: number, hi: number): number {
        return lo + (hi - lo) * this.next();
    }

    int(lo: number, hiInclusive: number): number {
        return lo + Math.floor(this.next() * (hiInclusive - lo + 1));
    }

    chance(p: number): boolean {
        return this.next() < p;
    }

    pick<T>(arr: T[]): T {
        return arr[Math.floor(this.next() * arr.length)];
    }

    /** 按权重抽取下标；权重全为0时返回 -1 */
    weightedIndex(weights: number[]): number {
        let total = 0;
        for (const w of weights) total += Math.max(0, w);
        if (total <= 0) return -1;
        let r = this.next() * total;
        for (let i = 0; i < weights.length; i++) {
            r -= Math.max(0, weights[i]);
            if (r < 0) return i;
        }
        return weights.length - 1;
    }
}
