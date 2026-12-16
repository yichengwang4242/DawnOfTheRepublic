/**
 * DebugPanel：开发者调试面板——修改指标、跳过回合、自动模拟、强制触发事件、查看事件条件、
 * 查看政策效果（经济杠杆及来源）、查看派系变化原因、重置游戏。
 * 所有操作都通过 GameManager.debug 完成，并在账簿中记为“调试面板修改”。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import type { AutoStrategy } from '../../core/DebugTools';
import type { ConditionExplain } from '../../core/types';
import { Theme } from '../Theme';
import { button, text, makeNode, drawRect, paintOf } from '../UIKit';
import { openModal, ModalHandle } from './Modal';
import { INDICATORS, FACTION_ATTRS } from '../../core/Indicators';
import { fmtIndicator, fmtSigned } from '../../core/Format';

const TABS = [
    { id: 'indicators', name: '修改指标' },
    { id: 'turns', name: '回合与模拟' },
    { id: 'events', name: '事件条件' },
    { id: 'levers', name: '政策效果' },
    { id: 'factions', name: '派系原因' },
];

let strategy: AutoStrategy = 'first';
let expandedEvent: string | null = null;

export class DebugPanel {
    static open(ui: UIManager): void {
        let handle: ModalHandle | null = null;
        const build = (c: Node, w: number): number => DebugPanel.build(ui, c, w, () => handle!.rebuild(build));
        handle = openModal(ui, 'debug', { width: 940, title: '开发者调试面板', dark: true, dismissOnShade: true }, build, () => DebugPanel.open(ui));
    }

    /** 一行放不下时自动换行的按钮组，返回下一行 y */
    static flow(c: Node, x0: number, y: number, maxW: number, h: number, items: { w: number; label: string; onClick: () => void; opts: any }[]): number {
        let x = x0;
        for (const it of items) {
            const bw = Math.min(it.w, maxW);
            if (x > x0 && x + bw > x0 + maxW) {
                x = x0;
                y += h + 8;
            }
            button(c, x, y, bw, h, it.label, it.onClick, it.opts);
            x += bw + 8;
        }
        return y + h;
    }

    static build(ui: UIManager, c: Node, w: number, redraw: () => void): number {
        const gm = ui.gm;
        if (!gm) return 40;
        let y = 12;
        y = DebugPanel.flow(c, 20, y, w - 40, 32, TABS.map(t => ({ w: w < 600 ? 104 : 130, label: t.name, onClick: () => { ui.selection.debugTab = t.id; redraw(); }, opts: { kind: ui.selection.debugTab === t.id ? 'primary' : 'quiet', size: Theme.fs.small } })));
        y += 14;
        const iw = w - 40;
        switch (ui.selection.debugTab) {
            case 'turns': return DebugPanel.turns(ui, c, y, iw, redraw);
            case 'events': return DebugPanel.events(ui, c, y, iw, redraw);
            case 'levers': return DebugPanel.levers(ui, c, y, iw);
            case 'factions': return DebugPanel.factions(ui, c, y, iw);
            default: return DebugPanel.indicators(ui, c, y, iw, redraw);
        }
    }

    static indicators(ui: UIManager, c: Node, y: number, iw: number, redraw: () => void): number {
        const gm = ui.gm!;
        const s = gm.state;
        const cols = iw >= 700 ? 2 : 1;
        const half = cols === 2 ? (iw - 20) / 2 : iw;
        const nameW = cols === 2 ? 120 : 104;
        const valW = cols === 2 ? 100 : 86;
        let i = 0;
        for (const d of INDICATORS) {
            if (d.key === 'moneyDemandBase') continue;
            const col = i % cols;
            const x = 20 + col * (half + 20);
            const v = s.country[d.key];
            let small = 1, big = 10;
            if (d.kind === 'currency') { small = 100; big = 1000; }
            if (d.kind === 'bigIndex') { small = v * 0.1; big = v; }
            if (d.key === 'recovery') { small = 0.05; big = 0.2; }
            text(c, x, y + 4, d.name, { size: Theme.fs.small, color: Theme.textOnDark, width: nameW, wrap: false, shrink: true });
            text(c, x + nameW + 2, y + 4, fmtIndicator(d.key, v), { size: Theme.fs.small, color: Theme.paper, bold: true, width: valW, align: 'right', wrap: false, shrink: true });
            const bx = x + nameW + valW + 12;
            const bw = Math.max(32, (half - nameW - valW - 12 - 12) / 4);
            const mk = (k: number, label: string, delta: number) => button(c, bx + k * (bw + 3), y, bw, 26, label, () => { gm.debug.addIndicator(d.key, delta); redraw(); }, { kind: 'quiet', size: Theme.fs.tiny });
            mk(0, '−−', -big); mk(1, '−', -small); mk(2, '+', small); mk(3, '++', big);
            if (col === cols - 1) y += 30;
            i++;
        }
        if (i % cols !== 0) y += 30;
        y += 16;
        text(c, 20, y, '派系属性（±5）', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        // 窄屏：派系名单独一行，属性两两一行
        const fNarrow = iw < 860;
        for (const f of gm.scenario.factions) {
            text(c, 20, y + 4, f.shortName, { size: Theme.fs.small, color: fNarrow ? Theme.copperLight : Theme.textOnDark, bold: fNarrow, width: 70, wrap: false });
            if (fNarrow) y += 28;
            let x = fNarrow ? 20 : 92;
            FACTION_ATTRS.forEach((a, ai) => {
                const v = (s.factions[f.id] as any)[a.key] as number;
                text(c, x, y + 4, `${a.name.replace('政府', '')} ${v.toFixed(0)}`, { size: Theme.fs.tiny, color: Theme.paper, width: 96, wrap: false, shrink: true });
                button(c, x + 98, y, 28, 26, '−', () => { gm.debug.addFaction(f.id, a.key, -5); redraw(); }, { kind: 'quiet', size: Theme.fs.tiny });
                button(c, x + 129, y, 28, 26, '+', () => { gm.debug.addFaction(f.id, a.key, 5); redraw(); }, { kind: 'quiet', size: Theme.fs.tiny });
                x += fNarrow ? 186 : 196;
                if (fNarrow && ai % 2 === 1 && ai < FACTION_ATTRS.length - 1) { x = 20; y += 30; }
            });
            y += 32;
        }
        return y + 16;
    }

    static turns(ui: UIManager, c: Node, y: number, iw: number, redraw: () => void): number {
        const gm = ui.gm!;
        const s = gm.state;
        text(c, 20, y, '自动批示策略', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        const strategies: { id: AutoStrategy; name: string }[] = [
            { id: 'first', name: '总选第一项' }, { id: 'random', name: '随机（含推行政策）' }, { id: 'passive', name: '消极（只选免费项）' },
        ];
        y = DebugPanel.flow(c, 20, y, iw, 32, strategies.map(st => ({ w: 200, label: st.name, onClick: () => { strategy = st.id; redraw(); }, opts: { kind: strategy === st.id ? 'primary' : 'quiet', size: Theme.fs.small } })));
        y += 16;
        text(c, 20, y, '跳过与模拟（按上述策略自动批示公文）', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        const run = (n: number) => {
            if (s.phase !== 'playing') { ui.toast('游戏已结束', true); return; }
            const from = gm.state.turn;
            gm.debug.simulate(n, strategy);
            ui.autosave();
            ui.toast(`已模拟 ${gm.state.turn - from + (gm.state.phase === 'ended' ? 1 : 0)} 个月${gm.state.phase === 'ended' ? '，执政结束' : ''}`);
            if (gm.state.phase === 'playing') redraw();
        };
        const runs = [1, 3, 6, 12].map(n => ({ w: iw < 600 ? 116 : 150, label: n === 1 ? '跳过 1 回合' : `模拟 ${n} 回合`, onClick: () => run(n), opts: { kind: 'normal', size: Theme.fs.small } }));
        runs.push({ w: iw < 600 ? 116 : 150, label: '模拟至结束', onClick: () => run(999), opts: { kind: 'danger', size: Theme.fs.small } });
        y = DebugPanel.flow(c, 20, y, iw, 36, runs);
        y += 18;
        text(c, 20, y, '重置', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        y = DebugPanel.flow(c, 20, y, iw, 36, [
            { w: 220, label: `重置游戏（种子 ${s.seed}）`, onClick: () => ui.startNewGame(s.seed, s.mode), opts: { kind: 'danger', size: Theme.fs.small } },
            { w: 220, label: '重置游戏（新种子）', onClick: () => ui.startNewGame(1 + Math.floor(Math.random() * 999999), s.mode), opts: { kind: 'danger', size: Theme.fs.small } },
        ]);
        y += 18;
        text(c, 20, y, '运行统计', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        const st = s.stats;
        const lines = [
            `回合 ${s.turn} / ${gm.maxTurns}（${gm.ctx.mode.name}）　种子 ${s.seed}　随机数状态 ${s.rngState}`,
            `政治资本：累计获得 ${st.pcEarned}，累计花费 ${st.pcSpent}，当前 ${s.country.politicalCapital}（上限 ${gm.scenario.meta.politics.pcCap}）`,
            `推行政策 ${st.policiesEnacted} 次，批示公文 ${st.eventsResolved} 份，紧急法令 ${st.emergencyDecrees} 次`,
            `累计印钞 ${fmtIndicator('treasury', st.moneyPrinted)}，累计发债 ${fmtIndicator('treasury', st.bondsIssued)}`,
            `数值保护（NaN 拦截）次数：${st.nanGuards}`,
            `待生效的延迟效果 ${s.delayed.length} 项，持续修正 ${s.modifiers.length} 项，已安排的后续事件 ${s.scheduledEvents.length} 个`,
        ];
        for (const l of lines) {
            const t = text(c, 20, y, l, { size: Theme.fs.small, color: Theme.textOnDark, width: iw });
            y += t.h + 4;
        }
        if (s.scheduledEvents.length > 0) {
            y += 6;
            for (const se of s.scheduledEvents) {
                const def = gm.scenario.eventMap[se.eventId];
                const t = text(c, 20, y, `▪ 第 ${se.dueTurn} 回合：${def ? def.title : se.eventId}（来源 ${se.source}）`, { size: Theme.fs.tiny, color: Theme.textDim, width: iw });
                y += t.h + 2;
            }
        }
        return y + 16;
    }

    static drawExplain(c: Node, x: number, y: number, w: number, ex: ConditionExplain, depth: number): number {
        const t = text(c, x + depth * 16, y, `${ex.pass ? '✓' : '✗'} ${ex.text}`, { size: Theme.fs.tiny, color: ex.pass ? Theme.goodOnDark : Theme.badOnDark, width: w - depth * 16 });
        y += t.h + 2;
        if (ex.children) for (const ch of ex.children) y = DebugPanel.drawExplain(c, x, y, w, ch, depth + 1);
        return y;
    }

    static events(ui: UIManager, c: Node, y: number, iw: number, redraw: () => void): number {
        const gm = ui.gm!;
        const infos = gm.debug.eventConditions();
        const eligible = infos.filter(i => i.eligible).length;
        text(c, 20, y, `共 ${infos.length} 个事件，本月满足随机触发条件的 ${eligible} 个。点击“条件”查看触发条件求值，“强制触发”将事件加入本月公文。`, { size: Theme.fs.small, color: Theme.textDim, width: iw });
        y += 46;
        for (const info of infos) {
            const def = gm.scenario.eventMap[info.eventId];
            const rowY = y;
            // 窄屏：标题与按钮一行，权重与原因在第二行
            const evNarrow = iw < 700;
            const rowH = evNarrow ? 52 : 30;
            const g = paintOf(makeNode('row', c, 20, y, iw, rowH));
            drawRect(g, 0, 0, iw, rowH, info.eligible ? Theme.green : Theme.ink, Theme.deskLine, 1);
            text(c, 30, y + 6, `${info.eligible ? '✓' : '✗'} ${def.title}`, { size: Theme.fs.small, color: info.eligible ? Theme.paper : Theme.textDim, bold: info.eligible, width: evNarrow ? iw - 190 : 260, wrap: false, shrink: true });
            text(c, evNarrow ? 30 : 296, evNarrow ? y + 30 : y + 7, `权重 ${info.weight.toFixed(1)} · ${def.priority === 'crisis' ? '危机 · ' : ''}${info.reasons.length ? info.reasons.join('；') : '可触发'}`, { size: Theme.fs.tiny, color: Theme.textDim, width: evNarrow ? iw - 20 : iw - 470, wrap: false, shrink: true });
            button(c, iw - 160, y + 3, 76, 24, expandedEvent === def.id ? '收起' : '条件', () => { expandedEvent = expandedEvent === def.id ? null : def.id; redraw(); }, { kind: 'quiet', size: Theme.fs.tiny });
            button(c, iw - 78, y + 3, 92, 24, '强制触发', () => {
                gm.debug.forceEvent(def.id);
                ui.toast(`已加入本月公文：${def.title}`);
                redraw();
            }, { kind: 'normal', size: Theme.fs.tiny, disabled: gm.state.phase !== 'playing' });
            y = rowY + rowH + 4;
            if (expandedEvent === def.id) {
                const meta = `ID ${def.id} · 最早第 ${def.earliestTurn} 回合${def.latestTurn !== undefined ? ` · 最晚第 ${def.latestTurn} 回合` : ''} · 冷却 ${def.cooldown} · ${def.repeatable ? '可重复' : '不可重复'}${def.chainOnly ? ' · 仅链式触发' : ''}`;
                const mt = text(c, 36, y, meta, { size: Theme.fs.tiny, color: Theme.textOnDark, width: iw - 32 });
                y += mt.h + 4;
                if (info.trigger) y = DebugPanel.drawExplain(c, 36, y, iw - 32, info.trigger, 0);
                else {
                    const t = text(c, 36, y, '（无触发条件）', { size: Theme.fs.tiny, color: Theme.textDim });
                    y += t.h;
                }
                const follow: string[] = [];
                for (const o of def.options) for (const f of o.followUps || []) follow.push(`选「${o.text}」→ ${f.delay} 个月后「${gm.scenario.eventMap[f.event] ? gm.scenario.eventMap[f.event].title : f.event}」${f.chance !== undefined ? `（概率 ${(f.chance * 100).toFixed(0)}%）` : ''}`);
                if (follow.length) {
                    const ft = text(c, 36, y + 4, '后续事件：\n' + follow.join('\n'), { size: Theme.fs.tiny, color: Theme.copperLight, width: iw - 32 });
                    y += ft.h + 8;
                }
                y += 8;
            }
        }
        return y + 12;
    }

    static levers(ui: UIManager, c: Node, y: number, iw: number): number {
        const gm = ui.gm!;
        const pe = gm.debug.policyEffects();
        text(c, 20, y, '经济杠杆合计（政策 × 执行效率 + 持续修正）', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        const keys = Object.keys(pe.totals).sort();
        if (keys.length === 0) {
            const t = text(c, 20, y, '当前没有任何生效的政策杠杆或持续修正。', { size: Theme.fs.small, color: Theme.textDim, width: iw });
            y += t.h + 8;
        }
        const colW = iw / 3;
        keys.forEach((k, i) => {
            text(c, 20 + (i % 3) * colW, y + Math.floor(i / 3) * 24, `${k} = ${fmtSigned(pe.totals[k], 3)}`, { size: Theme.fs.tiny, color: Theme.paper, width: colW - 10, wrap: false, shrink: true });
        });
        y += Math.ceil(keys.length / 3) * 24 + 16;
        text(c, 20, y, '来源明细', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        for (const sline of pe.sources) {
            const t = text(c, 20, y, `${sline.source}　→　${sline.lever} ${fmtSigned(sline.value, 3)}`, { size: Theme.fs.tiny, color: Theme.textOnDark, width: iw });
            y += t.h + 3;
        }
        y += 12;
        text(c, 20, y, '持续修正（事件带来的临时效果）', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        const mods = gm.state.modifiers;
        if (mods.length === 0) {
            const t = text(c, 20, y, '无', { size: Theme.fs.tiny, color: Theme.textDim });
            y += t.h;
        }
        for (const m of mods) {
            const t = text(c, 20, y, `${m.label}：${m.target} ${fmtSigned(m.add, 2)}（剩余 ${m.remaining} 个月，来源 ${m.source}）`, { size: Theme.fs.tiny, color: Theme.textOnDark, width: iw });
            y += t.h + 3;
        }
        y += 12;
        text(c, 20, y, '待生效的延迟效果', { size: Theme.fs.body, color: Theme.copperLight, bold: true });
        y += 30;
        for (const d of gm.state.delayed) {
            const t = text(c, 20, y, `第 ${d.dueTurn} 回合：${d.label}（来源 ${d.source}）`, { size: Theme.fs.tiny, color: Theme.textOnDark, width: iw });
            y += t.h + 3;
        }
        return y + 16;
    }

    static factions(ui: UIManager, c: Node, y: number, iw: number): number {
        const gm = ui.gm!;
        const fcols = iw >= 700 ? 2 : 1;
        const colW = fcols === 2 ? (iw - 20) / 2 : iw;
        const colY = [y, fcols === 2 ? y : Infinity];
        for (const f of gm.scenario.factions) {
            const col = colY[0] <= colY[1] ? 0 : 1;
            const x = 20 + col * (colW + 20);
            let yy = colY[col];
            const r = gm.debug.factionReasons(f.id);
            const st = gm.state.factions[f.id];
            text(c, x, yy, `${f.name}　支持 ${st.support.toFixed(1)} → 趋向 ${r.target.toFixed(1)}`, { size: Theme.fs.small, color: Theme.copperLight, bold: true, width: colW });
            yy += 24;
            for (const cp of r.support) {
                text(c, x + 10, yy, cp.label, { size: Theme.fs.tiny, color: Theme.textOnDark, width: colW - 80, wrap: false, shrink: true });
                text(c, x + colW - 70, yy, fmtSigned(cp.value, 1), { size: Theme.fs.tiny, color: cp.value >= 0 ? Theme.goodOnDark : Theme.badOnDark, width: 60, align: 'right', wrap: false });
                yy += 18;
            }
            if (r.radicalism.length > 0) {
                text(c, x, yy + 4, `激进程度 ${st.radicalism.toFixed(1)} 的构成`, { size: Theme.fs.tiny, color: Theme.copperLight, width: colW });
                yy += 24;
                for (const cp of r.radicalism) {
                    text(c, x + 10, yy, cp.label, { size: Theme.fs.tiny, color: Theme.textOnDark, width: colW - 80, wrap: false, shrink: true });
                    text(c, x + colW - 70, yy, fmtSigned(cp.value, 1), { size: Theme.fs.tiny, color: Theme.textDim, width: 60, align: 'right', wrap: false });
                    yy += 18;
                }
            }
            colY[col] = yy + 18;
        }
        return Math.max(...colY.filter(v => isFinite(v))) + 10;
    }
}
