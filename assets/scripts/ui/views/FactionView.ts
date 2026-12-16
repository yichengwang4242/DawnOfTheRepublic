/**
 * FactionView：社会派系——人口、支持度、影响力、组织能力、激进程度、核心诉求、
 * 态度成因（来自 FactionSystem 的支持度目标构成），以及该派系正在对国家产生的实际影响。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import type { FactionDef } from '../../core/types';
import type { GameManager } from '../../core/GameManager';
import { Theme } from '../Theme';

import { text, scroll, meter, hotspot, button, setRect } from '../UIKit';
import { pageHeader, sheet, para, PAD } from './ViewKit';
import { fmtSigned, fmtPct } from '../../core/Format';
import { supportLabel, radicalLabel, lastFactionDelta } from '../Present';
import { fmtIndicator } from '../../core/Format';

function impactLine(gm: GameManager, f: FactionDef): string {
    const c = gm.state.country;
    const dv = gm.ctx.country.derived();
    const st = gm.state.factions[f.id];
    const note = st.radicalism >= 55 && f.noteRadical ? f.noteRadical : f.note;
    if (note) {
        return note.replace('{parliament}', fmtPct(c.parliamentSupport, 0)).replace('{coupRisk}', dv.coupRisk.toFixed(0))
            .replace('{strike}', c.strikeIntensity.toFixed(0)).replace('{food}', c.foodSupply.toFixed(0))
            .replace('{output}', fmtIndicator('industrialOutput', c.industrialOutput)).replace('{efficiency}', (dv.efficiency * 100).toFixed(0) + '%');
    }
    switch (f.role) {
        case 'labor': return `罢工强度 ${c.strikeIntensity.toFixed(0)} / 100：罢工直接压低工业产出与企业税收。`;
        case 'agrarian': return `粮食供应 ${c.foodSupply.toFixed(0)}：农民的交售意愿决定城市口粮。`;
        case 'capital': return `工业生产指数 ${c.industrialOutput.toFixed(1)}：资本家的信心左右投资与产能恢复。`;
        case 'middle': return st.radicalism >= 55 ? '城市中产正在激进化，转向反共和的民族主义政党。' : `中产态度影响议会选票（当前议会支持 ${fmtPct(c.parliamentSupport, 0)}）。`;
        case 'military': return `政变风险 ${dv.coupRisk.toFixed(0)} / 100：军官集团是否忠于共和国。`;
        case 'bureaucracy': return `政策执行效率 ${(dv.efficiency * 100).toFixed(0)}%：官僚的配合程度决定政策落实与税收征管。`;
    }
    return '';
}

export class FactionView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const dv = gm.ctx.country.derived();
        // 默认每个阶层一张简卡（支持度、主要的加减分因素、危险时的警示），点按展开详情
        const hint = '点按卡片看详情';
        const hh = pageHeader(parent, w, '社会派系', `民意支持 ${dv.popularSupport.toFixed(0)} · 权力集团支持 ${dv.powerSupport.toFixed(0)}`, hint);
        const sv = scroll(parent, 0, hh, w, h - hh, 'faction');
        const c = sv.content;
        const cols = w >= 760 ? 2 : 1;
        const cw = Math.floor((w - PAD * (cols + 1)) / cols);
        const colY: number[] = [];
        for (let i = 0; i < cols; i++) colY.push(12);
        const gap = 12;

        for (const f of gm.scenario.factions) {
            const col = colY.indexOf(Math.min(...colY));
            const x = PAD + col * (cw + PAD);
            const sh = sheet(c, x, colY[col], cw);
            const n = sh.node;
            const iw = cw - 28;
            const open = ui.selection.factionId === f.id;
            const toggle = () => {
                ui.selection.factionId = ui.selection.factionId === f.id ? null : f.id;
                ui.renderCenter();
            };
            const y = open ? FactionView.full(ui, n, f, iw, toggle) : FactionView.brief(ui, n, f, iw, cw, toggle);
            sh.finish(y);
            colY[col] += y + gap;
        }
        sv.setContentHeight(Math.max(...colY) + 8);
    }

    /** 简卡：名称与支持度、支持度条、拉低与拉高支持度最多的因素；激进或敌视时加一行警示。整张卡可点按展开 */
    private static brief(ui: UIManager, n: Node, f: FactionDef, iw: number, cw: number, toggle: () => void): number {
        const gm = ui.gm!;
        const st = gm.state.factions[f.id];
        const col = st.support >= 55 ? Theme.good : st.support >= 40 ? Theme.copper : Theme.bad;
        // 整卡点按区域放在最底层，其余文字画在上面
        const hot = hotspot(n, 0, 0, cw, 10, toggle);
        let y = 12;
        text(n, 14, y, f.name, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: iw * 0.5, wrap: false, shrink: true });
        const d = lastFactionDelta(gm, f.id);
        const delta = Math.abs(d) >= 0.5 ? `  ${d > 0 ? '▲' : '▼'}${Math.abs(d).toFixed(0)}` : '';
        text(n, 14 + iw * 0.4, y + 1, `${st.support.toFixed(0)} ${supportLabel(st.support)}${delta}`, { size: Theme.fs.body, color: col, bold: true, width: iw * 0.6, align: 'right', wrap: false, shrink: true });
        y += 28;
        meter(n, 14, y, iw, 6, st.support / 100, col, Theme.paperDark, 0.5);
        y += 14;

        // 当前拉低和拉高支持度最多的因素（不含固定的“基本政治倾向”）。标签是中性的话题名，方向看正负号
        const comps = gm.ctx.factions.supportComponents(f.id).filter(x => x.label !== '基本政治倾向' && Math.abs(x.value) >= 0.5);
        const neg = comps.filter(x => x.value < 0).sort((a, b) => a.value - b.value)[0];
        const pos = comps.filter(x => x.value > 0).sort((a, b) => b.value - a.value)[0];
        if (f.interests.length) y = para(n, 14, y, iw, '诉求　' + f.interests.slice(0, 2).join('、'), { size: Theme.fs.small }) + 6;
        if (neg) y = para(n, 14, y, iw, '不满　' + neg.label, { size: Theme.fs.small, color: Theme.bad }) + 5;
        if (pos) y = para(n, 14, y, iw, '认可　' + pos.label, { size: Theme.fs.small, color: Theme.good }) + 5;

        // 危险信号：激进或敌视时，说明它正在对国家造成什么影响
        if (st.radicalism >= 55 || st.support < 30) {
            const impact = f.role === 'military' ? '军中不满可能威胁文官政府。' : impactLine(gm, f);
            y = para(n, 14, y, iw, impact, { size: Theme.fs.small, color: Theme.bad });
            y += 4;
        }
        text(n, 14, y, '详情 ▾', { size: Theme.fs.tiny, color: Theme.textInkDim, width: iw, align: 'right', wrap: false });
        y += 22;
        setRect(hot, 0, 0, cw, y);
        return y;
    }

    /** 完整卡片：简介、四项属性、核心诉求、态度成因与实际影响。手机上点标题或底部按钮收起 */
    private static full(ui: UIManager, n: Node, f: FactionDef, iw: number, collapse: (() => void) | null): number {
        const gm = ui.gm!;
        const st = gm.state.factions[f.id];
        let y = 14;
        if (collapse) hotspot(n, 0, 0, iw + 28, 40, collapse);
        const nm = text(n, 14, y, f.name, { size: Theme.fs.h2, color: Theme.textInk, bold: true, width: iw - 110 });
        text(n, 14, y + 4, collapse ? '收起 ▴' : `人口约 ${f.populationShare}%`, { size: Theme.fs.small, color: Theme.textInkDim, width: iw, align: 'right', wrap: false });
        y += nm.h + 4;
        y = para(n, 14, y, iw, (collapse ? `人口约 ${f.populationShare}%。` : '') + f.description, { size: Theme.fs.small, color: Theme.textInkDim });
        y += 10;

        // 四项属性
        const d = lastFactionDelta(gm, f.id);
        const attrs: { name: string; v: number; note: string; key: string; color: any }[] = [
            { name: '政府支持度', v: st.support, note: `${supportLabel(st.support)}${Math.abs(d) >= 0.5 ? '（' + fmtSigned(d, 1) + '）' : ''}`, key: 'support', color: st.support >= 55 ? Theme.good : st.support >= 40 ? Theme.copper : Theme.bad },
            { name: '政治影响力', v: st.influence, note: '', key: 'influence', color: Theme.textInk },
            { name: '组织能力', v: st.organization, note: '', key: 'organization', color: Theme.textInk },
            { name: '激进程度', v: st.radicalism, note: radicalLabel(st.radicalism), key: 'radicalism', color: st.radicalism >= 55 ? Theme.bad : Theme.textInk },
        ];
        for (const a of attrs) {
            const rowY = y;
            text(n, 14, y, a.name, { size: Theme.fs.small, color: Theme.textInk, width: 90, wrap: false });
            text(n, 104, y, a.v.toFixed(0), { size: Theme.fs.small, color: a.color, bold: true, width: 36, align: 'right', wrap: false });
            meter(n, 148, y + 8, Math.max(40, iw - 250), 5, a.v / 100, a.color, Theme.paperDark, a.key === 'support' ? 0.5 : undefined);
            text(n, 148 + Math.max(40, iw - 250) + 8, y, a.note, { size: Theme.fs.tiny, color: a.color, width: 100, wrap: false, shrink: true });
            ui.tooltip.bindIndicator(hotspot(n, 10, rowY - 2, iw + 8, 22, () => {}), `faction.${f.id}.${a.key}`);
            y += 24;
        }
        y += 6;

        // 核心诉求
        text(n, 14, y, '核心诉求', { size: Theme.fs.small, color: Theme.red, bold: true });
        y += 22;
        y = para(n, 14, y, iw, f.interests.map(x2 => '▪ ' + x2).join('\n'), { size: Theme.fs.small });
        y += 8;

        // 态度成因
        const comps = gm.ctx.factions.supportComponents(f.id).filter(x2 => Math.abs(x2.value) >= 0.5)
            .sort((a2, b2) => Math.abs(b2.value) - Math.abs(a2.value)).slice(0, 6);
        const target = gm.ctx.factions.supportTarget(f.id);
        text(n, 14, y, `态度成因（支持度趋向 ${target.toFixed(0)}）`, { size: Theme.fs.small, color: Theme.red, bold: true, width: iw });
        y += 22;
        for (const cp of comps) {
            text(n, 14, y, cp.label, { size: Theme.fs.small, color: Theme.textInk, width: iw - 70, wrap: false, shrink: true });
            text(n, iw - 56, y, fmtSigned(cp.value, 1), { size: Theme.fs.small, color: cp.value > 0 ? Theme.good : Theme.bad, bold: true, width: 70, align: 'right', wrap: false });
            y += 20;
        }
        y += 6;
        y = para(n, 14, y, iw, impactLine(gm, f), { size: Theme.fs.small, color: Theme.textInkDim, italic: true });
        y += 14;
        const related = gm.scenario.policies.filter(p => p.factionReactions[f.id] > 0);
        if (related.length) {
            button(n, 14, y, iw, 34, '查看该派支持的政策（' + related.length + '）', () => {
                ui.policyAudience = f.id;
                ui.selection.policy = related[0].id;
                ui.selection.policyDetail = false;
                ui.expandedPolicy = '';
                ui.openView('policy');
            }, { kind: 'paper', size: Theme.fs.small });
            y += 48;
        }
        if (collapse) {
            button(n, 14, y - 4, iw, 32, '收起 ▴', collapse, { kind: 'paper', size: Theme.fs.small });
            y += 40;
        }
        return y;
    }
}
