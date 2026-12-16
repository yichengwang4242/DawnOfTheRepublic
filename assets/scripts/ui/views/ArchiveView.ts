/**
 * ArchiveView：历史档案——大事记（每月的决定、政策变动与头条）、统计图表、往期报纸。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { text, scroll, button, makeNode, drawRect, hotspot, paintOf } from '../UIKit';
import { pageHeader, sheet, sectionTitle, para, PAD } from './ViewKit';
import { lineChart } from '../widgets/Chart';
import { INDICATORS, INDICATOR_MAP } from '../../core/Indicators';
import { fmtIndicator, fmtPct } from '../../core/Format';

const TABS = [
    { id: 'timeline', name: '大事记' },
    { id: 'charts', name: '统计图表' },
    { id: 'papers', name: '往期报纸' },
];

export class ArchiveView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const hh = pageHeader(parent, w, '历史档案', `${gm.state.history.length - 1} 个月的记录`);
        let tx = PAD;
        const tabW = Math.min(120, Math.floor((w - PAD * 2 - 16) / TABS.length));
        for (const t of TABS) {
            const active = ui.selection.archiveTab === t.id;
            button(parent, tx, hh + 8, tabW, 32, t.name, () => { ui.selection.archiveTab = t.id; ui.renderCenter(); }, { kind: active ? 'paper' : 'quiet', size: Theme.fs.small });
            tx += tabW + 8;
        }
        const top = hh + 48;
        if (ui.selection.archiveTab === 'charts') ArchiveView.charts(ui, parent, top, w, h - top);
        else if (ui.selection.archiveTab === 'papers') ArchiveView.papers(ui, parent, top, w, h - top);
        else ArchiveView.timeline(ui, parent, top, w, h - top);
    }

    static timeline(ui: UIManager, parent: Node, top: number, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const sv = scroll(parent, 0, top, w, h, 'archive-timeline');
        const sh = sheet(sv.content, PAD, 6, w - PAD * 2);
        const n = sh.node;
        const iw = w - PAD * 2 - 32;
        let y = 14;
        const snaps = s.history.filter(x => x.turn > 0).slice().reverse();
        if (snaps.length === 0) {
            y = para(n, 16, y, iw, '档案尚为空白。每个月结束后，这里会记录当月的决定、政策变动与报纸头条。', { size: Theme.fs.body, color: Theme.textInkDim });
        }
        for (const snap of snaps) {
            const paper = s.newspapers.find(p => p.turn === snap.turn);
            text(n, 16, y, `${snap.year}年${snap.month}月`, { size: Theme.fs.h3, color: Theme.red, bold: true, width: 130, wrap: false });
            // 窄屏：日期在上，内容在下
            const narrow = iw < 460;
            const sumX = narrow ? 16 : 150;
            const sw = iw - sumX + 16;
            let yy = narrow ? y + 26 : y;
            const v = snap.values;
            const summary = `通胀 ${fmtPct(v.inflation, 1)}/月 · 失业 ${fmtPct(v.unemployment, 1)} · 稳定 ${v.stability.toFixed(0)} · 合法性 ${v.legitimacy.toFixed(0)} · 国库 ${fmtIndicator('treasury', v.treasury)}`;
            yy = para(n, sumX, yy + 2, sw, summary, { size: Theme.fs.tiny, color: Theme.textInkDim });
            yy += 4;
            if (paper) {
                yy = para(n, sumX, yy, sw, '头条：' + paper.headline.headline, { size: Theme.fs.small, bold: true });
                yy += 3;
            }
            for (const d of snap.decisions) {
                yy = para(n, sumX, yy, sw, `▪ ${d.title}——${d.optionText}`, { size: Theme.fs.small });
                yy += 2;
            }
            for (const id of snap.enacted) {
                yy = para(n, sumX, yy, sw, `▪ 推行「${gm.scenario.policyMap[id] ? gm.scenario.policyMap[id].name : id}」`, { size: Theme.fs.small, color: Theme.good });
                yy += 2;
            }
            for (const id of snap.revoked) {
                yy = para(n, sumX, yy, sw, `▪ 撤销「${gm.scenario.policyMap[id] ? gm.scenario.policyMap[id].name : id}」`, { size: Theme.fs.small, color: Theme.bad });
                yy += 2;
            }
            y = Math.max(y + 26, yy) + 8;
            const g = paintOf(makeNode('sep', n, 16, y, iw, 1));
            drawRect(g, 0, 0, iw, 1, Theme.paperDark, null);
            y += 10;
        }
        y += 10;
        sh.finish(y);
        sv.setContentHeight(y + 20);
    }

    static charts(ui: UIManager, parent: Node, top: number, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const keys = INDICATORS.filter(d => d.visible).map(d => d.key).concat(['realWage', 'annualInflation']);
        const names: { [k: string]: string } = { realWage: '实际工资指数', annualInflation: '年化通胀率' };
        if (keys.indexOf(ui.selection.chartKey) < 0) ui.selection.chartKey = 'inflation';
        const narrow = w < 560;
        const pick = (parentNode: Node, x: number, y: number, bw: number, k: string) => {
            const sel = ui.selection.chartKey === k;
            const nm = names[k] || (INDICATOR_MAP[k] ? INDICATOR_MAP[k].name : k);
            button(parentNode, x, y, bw, 30, nm, () => { ui.selection.chartKey = k; ui.renderCenter(); }, { kind: sel ? 'paper' : 'quiet', size: Theme.fs.small, align: narrow ? 'center' : 'left', bold: sel });
        };
        let n: Node;
        let sh: ReturnType<typeof sheet>;
        let sv: ReturnType<typeof scroll>;
        let iw: number;
        if (narrow) {
            // 窄屏：图表在上，指标选择在图表下方（两列按钮）
            sv = scroll(parent, 0, top, w, h, 'archive-chart');
            sh = sheet(sv.content, PAD, 4, w - PAD * 2);
            n = sh.node;
            iw = w - PAD * 2 - 28;
        } else {
            const listW = 170;
            const lsv = scroll(parent, 0, top, listW, h, 'archive-chart-list');
            let ly = 4;
            for (const k of keys) {
                pick(lsv.content, PAD, ly, listW - PAD - 6, k);
                ly += 34;
            }
            lsv.setContentHeight(ly + 10);
            const rw = w - listW - PAD;
            sv = scroll(parent, listW, top, rw, h, 'archive-chart');
            sh = sheet(sv.content, 0, 4, rw - 4);
            n = sh.node;
            iw = rw - 4 - 28;
        }
        const hist = s.history;
        const xl = hist.map(x => `${x.year}.${x.month}`);
        const k = ui.selection.chartKey;
        const nm = names[k] || (INDICATOR_MAP[k] ? INDICATOR_MAP[k].name : k);
        const fmt = (v: number) => (k === 'realWage' ? v.toFixed(0) : k === 'annualInflation' ? fmtPct(v, 0) : fmtIndicator(k, v));
        let y = 14;
        const mainH = narrow ? 220 : 250;
        lineChart(n, 14, y, iw, mainH, hist.map(x => x.values[k]), { title: nm, format: fmt, xLabels: xl, color: Theme.red });
        y += mainH + 12;
        if (INDICATOR_MAP[k]) {
            y = para(n, 14, y, iw, INDICATOR_MAP[k].description, { size: Theme.fs.small, color: Theme.textInkDim });
            y += 12;
        }
        if (narrow) {
            y = sectionTitle(n, 14, y, iw, '选择指标');
            const pc = 2;
            const pw = Math.floor((iw - 8 * (pc - 1)) / pc);
            keys.forEach((k2, i) => pick(n, 14 + (i % pc) * (pw + 8), y + Math.floor(i / pc) * 36, pw, k2));
            y += Math.ceil(keys.length / pc) * 36 + 12;
        }
        y = sectionTitle(n, 14, y, iw, '派系支持度');
        const fc = narrow ? 2 : 3;
        const cw = Math.floor((iw - 12 * (fc - 1)) / fc);
        gm.scenario.factions.forEach((f, i) => {
            const col = i % fc, row = Math.floor(i / fc);
            lineChart(n, 14 + col * (cw + 12), y + row * 152, cw, 140, hist.map(x => x.factions[f.id]), { title: f.shortName, format: (v) => v.toFixed(0), xLabels: xl, color: Theme.green, ref: 50, log: false });
        });
        y += Math.ceil(gm.scenario.factions.length / fc) * 152 + 10;
        sh.finish(y);
        sv.setContentHeight(y + 20);
    }

    static papers(ui: UIManager, parent: Node, top: number, w: number, h: number): void {
        const gm = ui.gm!;
        const papers = gm.state.newspapers.slice().reverse();
        const sv = scroll(parent, 0, top, w, h, 'archive-papers');
        const c = sv.content;
        let y = 6;
        if (papers.length === 0) {
            text(c, PAD, y + 10, '尚无报纸。', { size: Theme.fs.body, color: Theme.textDim });
        }
        for (const p of papers) {
            const rowH = 54;
            const row = makeNode('row', c, PAD, y, w - PAD * 2, rowH);
            const g = paintOf(row);
            const paint = (hover: boolean) => { g.clear(); drawRect(g, 0, 0, w - PAD * 2, rowH, hover ? Theme.paperDark : Theme.paper, Theme.paperLine, 1); };
            paint(false);
            text(row, 14, 8, `第 ${p.issue} 期　${p.year}年${p.month}月`, { size: Theme.fs.tiny, color: Theme.textInkDim, width: 200, wrap: false });
            text(row, 14, 26, p.headline.headline, { size: Theme.fs.body, color: Theme.textInk, bold: true, width: w - PAD * 2 - 28, wrap: false, shrink: true });
            hotspot(row, 0, 0, w - PAD * 2, rowH, () => { ui.selection.newsTurn = p.turn; ui.openView('news'); }, {
                onEnter: () => paint(true), onLeave: () => paint(false),
            });
            y += rowH + 6;
        }
        sv.setContentHeight(y + 10);
    }
}
