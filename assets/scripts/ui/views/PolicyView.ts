/**
 * PolicyView：政策制定——按类别列出政策；右侧显示详情、成本、各类效果、派系反应、副作用、
 * 实施条件、财政部一个月推演，以及推行 / 撤销按钮。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import type { ConditionExplain, PolicyDef } from '../../core/types';
import type { ForecastResult } from '../../core/GameManager';
import { Theme } from '../Theme';
import { LAYOUT } from '../ViewIds';
import { text, scroll, button, makeNode, drawRect, hotspot, stamp, paintOf, textCentered, textWidth } from '../UIKit';
import { pageHeader, sheet, sectionTitle, para, dataRow, PAD } from './ViewKit';
import { fmtMoney, fmtIndicator, fmtIndicatorDelta, fmtSigned } from '../../core/Format';
import { INDICATOR_MAP } from '../../core/Indicators';
import { moneyStep, term } from '../../core/ScenarioTerms';

const FORECAST_KEYS = ['treasury', 'unemployment', 'inflation', 'industrialOutput', 'stability', 'legitimacy', 'parliamentSupport'];

export class PolicyView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const pol = gm.ctx.policies;
        const dv = gm.ctx.country.derived();
        const activeCount = Object.keys(s.policies).length;
        const hh = pageHeader(parent, w, '政策制定', `实施中 ${activeCount} 项 · 本月改革 ${pol.reformsThisTurn()} / ${dv.maxReforms}`, `政治资本 ${s.country.politicalCapital.toFixed(0)} 点`);
        const policies = gm.scenario.policies;
        if (!ui.selection.policy || !gm.scenario.policyMap[ui.selection.policy]) ui.selection.policy = policies[0].id;

        // 窄屏（竖屏手机）：列表与详情分两级，点按政策进入详情，左上角返回
        if (w < 560) {
            if (ui.selection.policyDetail) {
                const backH = 42;
                button(parent, PAD, hh + 5, 140, 32, '‹ 政策列表', () => { ui.selection.policyDetail = false; ui.renderCenter(); }, { kind: 'quiet', size: Theme.fs.small });
                PolicyView.buildDetail(ui, parent, 0, hh + backH, w, h - hh - backH, gm.scenario.policyMap[ui.selection.policy!]);
            } else {
                PolicyView.buildList(ui, parent, 0, hh, w, h - hh, true);
            }
            return;
        }

        const listW = Math.min(310, Math.floor(w * 0.37));
        const detailW = w - listW;
        PolicyView.buildList(ui, parent, 0, hh, listW, h - hh, false);

        /* 右：详情 */
        const def = gm.scenario.policyMap[ui.selection.policy!];
        PolicyView.buildDetail(ui, parent, listW, hh, detailW, h - hh, def);
    }

    /** 政策列表（按类别）。narrow：整屏宽度，点按进入详情 */
    static buildList(ui: UIManager, parent: Node, x0: number, y0: number, listW: number, h: number, narrow: boolean): void {
        const gm = ui.gm!;
        const pol = gm.ctx.policies;
        const policies = gm.scenario.policies;
        const audience = gm.scenario.factionMap[ui.policyAudience];
        const lsv = scroll(parent, x0, y0, listW, h, 'policy-list-' + ui.policyAudience);
        const lc = lsv.content;
        const lbg = makeNode('bg', lc, 0, 0, listW, 10);
        let y = 8;
        if (audience) {
            button(lc, 8, y, listW - 16, 34, audience.shortName + '支持 · 显示全部 ×', () => {
                ui.policyAudience = '';
                ui.renderCenter();
            }, { kind: 'quiet', size: Theme.fs.small });
            y += 42;
        }
        for (const cat of gm.scenario.meta.policyCategories) {
            const items = policies.filter(p => p.category === cat.id && (!audience || p.factionReactions[audience.id] > 0));
            if (items.length === 0) continue;
            text(lc, PAD, y + 4, cat.name, { size: Theme.fs.small, color: Theme.copperLight, bold: true });
            y += 26;
            for (const p of items) {
                const st = pol.status(p.id);
                const sel = !narrow && ui.selection.policy === p.id;
                const rowH = narrow ? 56 : 52;
                const row = makeNode('row', lc, 8, y, listW - 16, rowH);
                const g = paintOf(row);
                if (sel) drawRect(g, 0, 0, listW - 16, rowH, Theme.paper, null);
                else drawRect(g, 0, 0, listW - 16, rowH, null, Theme.deskLine, 1);
                if (st.active) drawRect(g, 0, 0, 4, rowH, st.inEffect ? Theme.good : Theme.copper, null);
                const ink = sel ? Theme.textInk : Theme.textOnDark;
                const dim = sel ? Theme.textInkDim : Theme.textDim;
                text(row, 12, 6, p.name, { size: Theme.fs.body, color: ink, bold: true, width: listW - 110, wrap: false, shrink: true });
                let tag = '';
                let tagCol = dim;
                if (st.active) {
                    tag = st.inEffect ? '实施中' : '筹备中';
                    tagCol = st.inEffect ? (sel ? Theme.good : Theme.goodOnDark) : Theme.copper;
                } else if (st.canEnact) {
                    tag = '可推行';
                    tagCol = sel ? Theme.red : Theme.copperLight;
                } else {
                    tag = '暂不可行';
                }
                text(row, listW - 100 - (narrow ? 14 : 0), 8, tag, { size: Theme.fs.tiny, color: tagCol, width: 80, align: 'right', wrap: false, bold: true });
                if (narrow) text(row, listW - 34, rowH / 2 - 11, '›', { size: Theme.fs.h2, color: Theme.textDim, width: 14, wrap: false });
                const monthly = pol.monthlyCost(p.id);
                const costStr = `政治资本 ${st.pcCost}${st.needsDecree ? `（${term('decree', '紧急法令')}）` : ''} · ${monthly !== 0 ? `每月 ${fmtMoney(monthly, false)}` : p.upfrontCost > 0 ? `一次性 ${fmtMoney(p.upfrontCost, false)}` : '无财政支出'}`;
                text(row, 12, narrow ? 32 : 30, costStr, { size: Theme.fs.tiny, color: dim, width: listW - (narrow ? 60 : 40), wrap: false, shrink: true });
                hotspot(row, 0, 0, listW - 16, rowH, () => {
                    ui.expandedPolicy = '';
                    ui.selection.policy = p.id;
                    if (narrow) ui.selection.policyDetail = true;
                    ui.renderCenter();
                });
                y += rowH + 6;
            }
            y += 6;
        }
        y += 10;
        drawRect(paintOf(lbg), 0, 0, listW, Math.max(y, h), Theme.desk, null);
        lsv.setContentHeight(y);
    }

    static buildDetail(ui: UIManager, parent: Node, x: number, y0: number, w: number, h: number, def: PolicyDef): void {
        const gm = ui.gm!;
        const s = gm.state;
        const pol = gm.ctx.policies;
        const st = pol.status(def.id);
        // 手机：推行 / 撤销按钮固定在详情底部，不必滚到最后
        const pinned = LAYOUT.compact && s.phase === 'playing';
        const barH = pinned ? 54 : 0;
        if (pinned) PolicyView.buildActionBar(ui, parent, x, y0 + h - barH, w, barH, def);
        const sv = scroll(parent, x, y0, w, h - barH, 'policy-detail-' + def.id);
        const c = sv.content;
        const sh = sheet(c, PAD, 10, w - PAD * 2);
        const n = sh.node;
        const iw = w - PAD * 2 - 32;
        let y = 16;
        const catName = (gm.scenario.meta.policyCategories.find(cc => cc.id === def.category) || { name: def.category }).name;
        const s1 = stamp(n, 16, y, catName, Theme.red);
        let sx = 16 + s1.boxW + 6;
        if (st.active) {
            const s2 = stamp(n, sx, y, st.inEffect ? '实施中' : '筹备中', st.inEffect ? Theme.good : Theme.copper);
            sx += s2.boxW + 6;
        }
        if (def.requiresParliament) stamp(n, sx, y, st.needsDecree ? `须以${term('decree', '紧急法令')}推行` : `需${term('parliament', '议会')}通过`, st.needsDecree ? Theme.red : Theme.textInkDim);
        y += s1.h + 8;
        const t = text(n, 16, y, def.name, { size: Theme.fs.h1, color: Theme.textInk, bold: true, width: iw });
        y += t.h + 6;
        y = para(n, 16, y, iw, def.description, { size: Theme.fs.body, color: Theme.textInk });
        y += 12;

        // 当前状态
        if (st.active) {
            const ap = s.policies[def.id];
            const rec = s.policyRecords[def.id];
            const msg = ap.enactedTurn === 0
                ? `开局时已在实施，至今 ${rec ? rec.turnsInEffect : 0} 个月。`
                : st.inEffect
                ? `已于第 ${ap.enactedTurn} 回合推行，已生效 ${rec ? rec.turnsInEffect : 0} 个月。${ap.viaDecree ? `（以${term('decree', '紧急法令')}推行）` : ''}`
                : `已于第 ${ap.enactedTurn} 回合推行，将于第 ${ap.inEffectFrom} 回合起生效。`;
            y = para(n, 16, y, iw, msg, { size: Theme.fs.small, color: Theme.good, bold: true });
            y += 10;
        }

        const expanded = ui.expandedPolicy === def.id;
        if (!expanded) {
            const monthly = pol.monthlyCost(def.id);
            const costs: string[] = [];
            if (!st.active && def.upfrontCost) costs.push('前期投入 ' + fmtMoney(def.upfrontCost));
            if (monthly) costs.push((monthly > 0 ? '每月支出 ' : '每月节省 ') + fmtMoney(Math.abs(monthly)));
            if (!st.active) {
                costs.push(def.delay ? def.delay + ' 个月后生效' : '立即生效');
                if (!def.revocable) costs.push('不可撤销');
                else if (def.minDuration) costs.push('至少实施 ' + def.minDuration + ' 个月');
            }
            if (costs.length) y = para(n, 16, y, iw, costs.join(' · '), { size: Theme.fs.small, bold: true }) + 10;
            const effect = def.brief ? def.brief[0] : def.summary.ongoing[0] || def.summary.immediate[0] || def.summary.longTerm[0];
            if (effect) y = para(n, 16, y, iw, '影响　' + effect, { size: Theme.fs.small }) + 6;
            const risk = def.brief ? def.brief[1] : def.sideEffects.find(r => !r.startsWith('每月')) || def.sideEffects[0];
            if (risk) y = para(n, 16, y, iw, '风险　' + risk, { size: Theme.fs.small, color: Theme.bad }) + 8;
            const ids = Object.keys(def.factionReactions).sort((a,b) => def.factionReactions[b] - def.factionReactions[a]);
            const positions: string[] = [];
            if (ids.length && def.factionReactions[ids[0]] > 0) positions.push('赞成：' + gm.scenario.factionMap[ids[0]].shortName);
            const last = ids[ids.length - 1];
            if (last && def.factionReactions[last] < 0) positions.push('反对：' + gm.scenario.factionMap[last].shortName);
            if (positions.length) y = para(n, 16, y, iw, positions.join('　'), { size: Theme.fs.small, color: Theme.textInkDim }) + 8;
        }
        button(n, 16, y, iw, 34, expanded ? '收起详情 ▴' : '查看全部影响与财政推演 ▾', () => {
            ui.expandedPolicy = expanded ? '' : def.id;
            ui.renderCenter();
        }, { kind: 'paper', size: Theme.fs.small });
        y += 46;
        if (expanded) {
            // 成本与时间
            y = sectionTitle(n, 16, y, iw, '成本与时间');
            const half = iw / 2;
            const monthly = pol.monthlyCost(def.id);
            const cells: [string, string][] = [
                ['政治资本', `${st.pcCost} 点${st.needsDecree ? `（含${term('decree', '紧急法令')}附加）` : ''}`],
                ['前期投入', def.upfrontCost > 0 ? fmtMoney(def.upfrontCost) : '无'],
                ['每月财政', monthly > 0 ? `支出 ${fmtMoney(monthly)}` : monthly < 0 ? `节省 ${fmtMoney(-monthly)}` : '不直接增减支出'],
                ['生效时间', def.delay > 0 ? `推行 ${def.delay} 个月后` : '立即生效'],
                ['最短实施期', def.minDuration > 0 ? `${def.minDuration} 个月` : '无'],
                ['可否撤销', def.revocable ? `可以（需 ${def.revokePcCost} 点政治资本）` : '不可撤销'],
            ];
            if (iw < 440) {
                // 窄屏：每项一行
                for (const a of cells) y += dataRow(n, 16, y, iw, [{ text: a[0], w: 96, color: Theme.textInkDim }, { text: a[1], w: iw - 96, bold: true }]);
                y += 8;
            }
            for (let i = 0; i < cells.length && iw >= 440; i += 2) {
                const a = cells[i], b = cells[i + 1];
                dataRow(n, 16, y, half - 8, [{ text: a[0], w: 90, color: Theme.textInkDim }, { text: a[1], w: half - 98, bold: true }]);
                if (b) dataRow(n, 16 + half, y, half, [{ text: b[0], w: 90, color: Theme.textInkDim }, { text: b[1], w: half - 90, bold: true }]);
                y += 26;
            }
            y += 10;

            // 效果
            const list = (title: string, items: string[], color = Theme.textInk) => {
                if (items.length === 0) return;
                y = sectionTitle(n, 16, y, iw, title);
                for (const it of items) {
                    y = para(n, 16, y, iw, '▪ ' + it, { size: Theme.fs.small, color });
                    y += 3;
                }
                y += 10;
            };
            list('即时效果', def.summary.immediate);
            list('每月持续效果', def.summary.ongoing);
            list('长期效果', def.summary.longTerm);

            // 派系反应
            const reacts = Object.keys(def.factionReactions);
            if (reacts.length > 0) {
                y = sectionTitle(n, 16, y, iw, '派系反应', true, '支持度长期变化');
                const rc = iw < 440 ? 2 : 3;
                const colW = iw / rc;
                reacts.forEach((fid, i) => {
                    const f = gm.scenario.factionMap[fid];
                    const v = def.factionReactions[fid];
                    const word = v >= 8 ? '热烈欢迎' : v >= 3 ? '赞成' : v > 0 ? '略有好感' : v <= -8 ? '强烈反对' : v <= -3 ? '反对' : '略有不满';
                    const cx = 16 + (i % rc) * colW;
                    const cy = y + Math.floor(i / rc) * 24;
                    text(n, cx, cy, `${f ? f.shortName : fid}`, { size: Theme.fs.small, color: Theme.textInk, width: 54, wrap: false });
                    text(n, cx + 54, cy, `${fmtSigned(v, 0)} ${word}`, { size: Theme.fs.small, color: v > 0 ? Theme.good : Theme.bad, bold: true, width: colW - 60, wrap: false, shrink: true });
                });
                y += Math.ceil(reacts.length / rc) * 24 + 10;
            }

            list('副作用与风险', def.sideEffects, Theme.bad);

            // 实施条件
            if (st.conditionExplain) {
                y = sectionTitle(n, 16, y, iw, '实施条件');
                y = PolicyView.drawExplain(n, 16, y, iw, st.conditionExplain, 0);
                y += 10;
            }

            // 推演
            if (s.phase === 'playing' && (st.canEnact || st.canRevoke)) {
                const base = gm.forecast();
                const alt = st.active ? gm.forecast(g => g.revokePolicy(def.id).ok) : gm.forecast(g => g.enactPolicy(def.id).ok);
                if (base && alt) {
                    y = sectionTitle(n, 16, y, iw, '财政部推演', true, '本月末，不含待批公文');
                    y = PolicyView.drawForecast(n, 16, y, iw, base, alt, st.active ? '撤销' : '推行', gm);
                    if (!st.active && def.delay > 0) {
                        y = para(n, 16, y + 4, iw, `注：该政策 ${def.delay} 个月后才生效，短期推演主要反映前期投入与各派系的即时反应。`, { size: Theme.fs.tiny, color: Theme.textInkDim, italic: true });
                    }
                    y += 12;
                }
            }

        }

        // 不可行原因
        const reasons = st.active ? st.revokeReasons : st.reasons;
        if (reasons.length > 0 && s.phase === 'playing') {
            for (const r of reasons) {
                y = para(n, 16, y, iw, '✗ ' + r, { size: Theme.fs.small, color: Theme.bad });
                y += 2;
            }
            y += 8;
        }

        // 按钮
        if (s.phase === 'playing' && !pinned) {
            if (!st.active) {
                button(n, 16, y, 220, 42, `推行（${st.pcCost} 点）`, () => PolicyView.act(ui, def, 'enact'), { kind: 'primary', disabled: !st.canEnact, size: Theme.fs.h3 });
            } else {
                button(n, 16, y, 220, 42, `撤销（${def.revokePcCost} 点）`, () => PolicyView.act(ui, def, 'revoke'), { kind: 'danger', disabled: !st.canRevoke, size: Theme.fs.h3 });
            }
            y += 56;
        }
        sh.finish(y + 4);
        sv.setContentHeight(y + 30);
    }

    /** 手机：详情底部的固定操作条（左侧一句状态说明，右侧按钮） */
    static buildActionBar(ui: UIManager, parent: Node, x: number, y: number, w: number, h: number, def: PolicyDef): void {
        const gm = ui.gm!;
        const pol = gm.ctx.policies;
        const st = pol.status(def.id);
        const bar = makeNode('actionbar', parent, x, y, w, h);
        const g = paintOf(bar);
        drawRect(g, 0, 0, w, h, Theme.ink, null);
        drawRect(g, 0, 0, w, 1, Theme.copper, null);
        const bw = Math.min(200, Math.round(w * 0.42));
        const reasons = st.active ? st.revokeReasons : st.reasons;
        let note: string;
        let noteCol = Theme.textDim;
        if (reasons.length > 0) {
            note = '✗ ' + reasons[0] + (reasons.length > 1 ? `（另 ${reasons.length - 1} 条，见上文）` : '');
            noteCol = Theme.badOnDark;
        } else if (st.active) {
            note = def.revocable ? `撤销需 ${def.revokePcCost} 点政治资本` : '该政策不可撤销';
        } else {
            // 政治资本已写在按钮上，这里只说按钮说不下的：每月收支与生效时间
            const monthly = pol.monthlyCost(def.id);
            const parts: string[] = [];
            if (monthly > 0) parts.push(`每月支出 ${fmtMoney(monthly)}`);
            else if (monthly < 0) parts.push(`每月节省 ${fmtMoney(-monthly)}`);
            parts.push(def.delay > 0 ? `${def.delay} 个月后生效` : '立即生效');
            note = parts.join(' · ');
            // 一行放不下时按项分行，不让“2 / 个月后生效”这样在中间断开
            if (textWidth(note, Theme.fs.small) > w - bw - PAD * 3) note = parts.join('\n');
        }
        const noteW = w - bw - PAD * 3;
        const noteSize = textWidth(note, Theme.fs.small) > noteW * 2 ? Theme.fs.tiny : Theme.fs.small;
        textCentered(bar, PAD, 1, noteW, h - 1, note, { size: noteSize, color: noteCol, lineHeight: noteSize + 5 });
        if (!st.active) {
            button(bar, w - bw - PAD, 7, bw, h - 14, `推行（${st.pcCost} 点）`, () => PolicyView.act(ui, def, 'enact'), { kind: 'primary', disabled: !st.canEnact, size: Theme.fs.body });
        } else {
            button(bar, w - bw - PAD, 7, bw, h - 14, `撤销（${def.revokePcCost} 点）`, () => PolicyView.act(ui, def, 'revoke'), { kind: 'danger', disabled: !st.canRevoke, size: Theme.fs.body });
        }
    }

    static act(ui: UIManager, def: PolicyDef, kind: 'enact' | 'revoke'): void {
        const gm = ui.gm!;
        const r = kind === 'enact' ? gm.enactPolicy(def.id) : gm.revokePolicy(def.id);
        if (!r.ok) {
            ui.toast(r.message, true);
            return;
        }
        const parts = r.changes.filter(ch => !ch.target.startsWith('flag.')).slice(0, 6).map(ch => `${ch.label} ${ch.text}`);
        ui.toast(r.message + (parts.length ? '：' + parts.join('，') : ''));
        ui.autosave();
    }

    static drawExplain(n: Node, x: number, y: number, w: number, ex: ConditionExplain, depth: number): number {
        const mark = ex.pass ? '✓' : '✗';
        y = para(n, x + depth * 16, y, w - depth * 16, `${mark} ${ex.text}`, { size: Theme.fs.small, color: ex.pass ? Theme.good : Theme.bad });
        y += 2;
        if (ex.children) for (const ch of ex.children) y = PolicyView.drawExplain(n, x, y, w, ch, depth + 1);
        return y;
    }

    static drawForecast(n: Node, x: number, y: number, w: number, base: ForecastResult, alt: ForecastResult, verb: string, gm: any): number {
        y += dataRow(n, x, y, w, [
            { text: '指标', w: w * 0.34, color: Theme.textInkDim },
            { text: `不${verb}`, w: w * 0.22, align: 'right', color: Theme.textInkDim },
            { text: `${verb}`, w: w * 0.22, align: 'right', color: Theme.textInkDim },
            { text: '差异', w: w * 0.22, align: 'right', color: Theme.textInkDim },
        ]);
        for (const k of FORECAST_KEYS) {
            const def = INDICATOR_MAP[k];
            const a = base.country[k], b = alt.country[k];
            const d = b - a;
            const eps = def.kind === 'currency' ? moneyStep() : 0.05;
            let good: boolean | null = null;
            if (Math.abs(d) > eps) {
                good = def.higherIsBetter === null ? null : (d > 0) === def.higherIsBetter;
                if (k === 'inflation') good = d < 0;
            }
            y += dataRow(n, x, y, w, [
                { text: def.name, w: w * 0.34 },
                { text: fmtIndicator(k, a), w: w * 0.22, align: 'right' },
                { text: fmtIndicator(k, b), w: w * 0.22, align: 'right', bold: true },
                { text: Math.abs(d) > eps ? fmtIndicatorDelta(k, d) : '—', w: w * 0.22, align: 'right', color: good === null ? Theme.textInkDim : good ? Theme.good : Theme.bad },
            ]);
        }
        // 派系支持变化
        const parts: string[] = [];
        for (const f of gm.scenario.factions) {
            const d = alt.factions[f.id].support - base.factions[f.id].support;
            if (Math.abs(d) >= 0.5) parts.push(`${f.shortName}${fmtSigned(d, 1)}`);
        }
        if (parts.length > 0) {
            y = para(n, x, y + 4, w, '派系支持度：' + parts.join('　'), { size: Theme.fs.small, color: Theme.textInk });
        }
        if (alt.ended && !base.ended) y = para(n, x, y + 4, w, `警告：此举可能导致执政终结（${alt.endingName}）`, { size: Theme.fs.small, color: Theme.bad, bold: true });
        return y;
    }
}
