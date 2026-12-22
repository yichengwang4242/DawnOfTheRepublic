import { isEnglish, localize } from '../../core/Locale';
/**
 * OfficeView：政府办公室——本月国情报告、顾问意见、待批公文、本月已作决定。
 */
import { Node } from 'cc';
import type { UIManager } from '../UIManager';
import { Theme } from '../Theme';
import { text, button, scroll, stamp, hotspot } from '../UIKit';
import { pageHeader, sheet, sectionTitle, para, dataRow, PAD } from './ViewKit';
import { colorFor, ORIGIN_NAMES } from '../Present';
import { fmtMoney } from '../../core/Format';
import { INDICATORS } from '../../core/Indicators';
import { term } from '../../core/ScenarioTerms';

export class OfficeView {
    static build(ui: UIManager, parent: Node, w: number, h: number): void {
        const gm = ui.gm!;
        const s = gm.state;
        const d = gm.ctx.date;
        const hh = pageHeader(parent, w, '政府办公室', `${term('office', '总理府')} · ${d.year}年${d.month}月`, s.phase === 'ended' ? '执政已结束' : `剩余 ${gm.maxTurns - s.turn + 1} 个月`);
        const sv = scroll(parent, 0, hh, w, h - hh, 'office');
        const c = sv.content;
        // 窄屏（竖屏手机）单栏：先待批公文与本月决定，再国情报告，最后报纸
        const single = w < 640;
        const leftW = single ? w - PAD * 2 : Math.floor((w - PAD * 3) * 0.56);
        const rightW = single ? leftW : w - PAD * 3 - leftW;
        const lx = PAD, rx = single ? PAD : PAD * 2 + leftW;

        /* 左：国情报告。默认展示剧本重点和当前警示，可展开完整报告 */
        const rep = s.report;
        const brief = !ui.selection.fullReport;
        const sh = sheet(c, lx, 12, leftW);
        const n = sh.node;
        const iw = leftW - 32;
        let y = 16;
        text(n, 16, y, term('memoHeader', '机密 · 呈总理阅'), { size: Theme.fs.tiny, color: Theme.red, bold: true });
        text(n, 16, y, `第 ${s.turn} 号`, { size: Theme.fs.tiny, color: Theme.textInkDim, width: iw, align: 'right', wrap: false });
        y += 20;
        y = sectionTitle(n, 16, y, iw, !rep ? '国情报告' : brief ? `本月要点 · ${d.year}年${d.month}月` : rep.title);
        if (rep) {
            let lines = rep.lines;
            if (brief) {
                lines = [];
                const c = s.country;
                const note = (title: string, body: string, urgent = false) => {
                    y = para(n, 16, y, iw, title, { size: Theme.fs.small, color: urgent ? Theme.bad : Theme.red, bold: true }) + 4;
                    y = para(n, 16, y, iw, body, { size: Theme.fs.body }) + 12;
                };
                const risk = s.warnings[0];
                if (risk) note(risk.name, risk.text + ' ' + risk.advice, true);
                if (s.scenarioId === 'france1848') {
                    const farmers = gm.ctx.role('agrarian');
                    if (s.flags.prince_return && s.turn <= 10) {
                        const vote = s.flags.grevy ? '议会将选出总统，争取过半议员支持。' :
                            '亲王若拿到半数选票，政府将失去行政权。';
                        note('十二月大选', '路易·拿破仑预计得票 ' + c.challenger.toFixed(1) + '%。' + vote);
                    } else if (farmers) note('外省民意', '农民支持度 ' + farmers.support.toFixed(0) +
                        '。' + (s.turn <= 10 ? '巴黎的街垒能推翻政府，乡村的选票能决定谁执政。' :
                        '议会支持率 ' + c.parliamentSupport.toFixed(0) + '%。'));
                } else if (s.scenarioId === 'colombia1948') {
                    // 自由党弃选的门槛与总统选举事件中的判定一致（见 docs/scenario-colombia1948.md §3）。
                    const level = '乡间暴力 ' + (c.violence || 0).toFixed(0) + ' / 100。';
                    const limit = 45 + 10 * Math.min(2, s.flags.guarantees || 0);
                    const cabinet = s.flags.liberal_coalition ? '自由党人仍在内阁。' : '自由党人不在内阁。';
                    if (s.flags.free_election) note('选举之后', '总统选举已在两党参加下举行。' + level);
                    else if (s.flags.unopposed) note('选举之后', '自由党没有参加总统选举。' + level, true);
                    else if (s.flags.congress_closed) note('国会与选举', '国会已被关闭，自由党不会参加总统选举。' + level, true);
                    else note('乡间暴力', (s.flags.election_postponed ? '总统选举改在1950年5月举行。' : '') + level +
                        '总统选举时暴力达到 ' + limit + '，或自由党人支持度低于 25，自由党就会撤回候选人。' + cabinet,
                        (c.violence || 0) >= limit - 8);
                } else if (s.scenarioId === 'mexico1911') {
                    // 指挥官倒戈的门槛与首都兵变事件（ten_days）中的判定一致（见 docs/scenario-mexico1911.md §3）。
                    const plot = c.conspiracy || 0;
                    const guard = 8 * Math.min(2, s.flags.loyal_garrison || 0);
                    const levels = '旧势力密谋 ' + plot.toFixed(0) + '，各地叛乱 ' + (c.violence || 0).toFixed(0) + '。';
                    if (s.flags.government_moved) note('首都之外', '首都在叛军手里，政府正在外地召集军队。' + levels, true);
                    else if (s.turn > 16) note('兵变之后', '首都守住了，任期到1916年11月30日为止。' + levels);
                    else note('将军与二月', levels + '1913年2月首都会发生兵变。' +
                        (s.flags.huerta === 2 ? '' : '密谋低于 ' + (35 + guard) + ' 时，韦尔塔将军守得住首都。') +
                        '密谋低于 ' + (50 + guard) + ' 时，安赫莱斯将军守得住首都。' +
                        (s.flags.angeles ? '他手里有可以调回首都的部队。' : '他手里还没有可以调回首都的部队。'),
                        plot >= (s.flags.angeles ? 50 : 35) + guard - 4);
                } else if (s.scenarioId === 'korea1960') {
                    const plot = s.flags.coup_plot || 0;
                    const situation = plot >= 3 ? '军中密谋已迫在眉睫。' : plot >= 2 ? '军中已有具体密谋。' :
                        plot ? '军中有密谋的传闻。' : '暂无新的密谋线索。';
                    note('军情与援助', situation + '当前每月外援基数为' + fmtMoney(c.foreignAid || 0) + '。', plot >= 2);
                } else {
                    const burden = c.reparations > 0 ? '每月赔款 ' + fmtMoney(c.reparations) + '。' :
                        (s.flags.blockade ? '封锁仍在持续，粮食供应 ' + c.foodSupply.toFixed(0) + ' / 100。' : '');
                    note('物价与外部压力', burden + '月通胀率 ' + c.inflation.toFixed(1) + '%，货币信用 ' + c.currencyCredibility.toFixed(0) + '。');
                }
                if (!risk && s.turn > 1) {
                    const changes = rep.lines.filter(l => l.good === false).slice(0, 2);
                    if (changes.length) note('上月恶化', changes.map(l => l.label + ' ' + l.delta).join('　'));
                }
            }
            if (lines.length > 0) y += dataRow(n, 16, y, iw, [
                { text: '项目', w: iw * 0.38, color: Theme.textInkDim },
                { text: '当前', w: iw * 0.3, color: Theme.textInkDim, align: 'right' },
                { text: '上月变化', w: iw * 0.32, color: Theme.textInkDim, align: 'right' },
            ]);
            for (const ln of lines) {
                const rowY = y;
                y += dataRow(n, 16, y, iw, [
                    { text: ln.label, w: iw * 0.38 },
                    { text: ln.value, w: iw * 0.3, align: 'right', bold: true },
                    { text: ln.delta, w: iw * 0.32, align: 'right', color: colorFor(ln.good, false) },
                ]);
                const key = keyForLabel(ln.label);
                if (key) ui.tooltip.bindIndicator(hotspot(n, 12, rowY - 2, iw + 8, 24, () => {}), 'state.' + key);
            }
            y += 14;
            const advisors = brief ? rep.advisors.slice(0, 1) : rep.advisors;
            if (advisors.length > 0) {
                y = sectionTitle(n, 16, y, iw, brief ? '内阁意见' : '内阁成员意见');
                for (const a of advisors) {
                    const sp = text(n, 16, y, a.speaker + '：', { size: Theme.fs.small, color: Theme.textInk, bold: true, width: iw });
                    y += sp.h;
                    y = para(n, 28, y, iw - 12, '“' + a.text + '”', { size: Theme.fs.small, color: Theme.textInkDim });
                    y += 8;
                }
            }
            if (!brief && rep.warnings.length > 0) {
                y += 4;
                y = sectionTitle(n, 16, y, iw, '情报部门警示');
                for (const wtxt of rep.warnings) {
                    y = para(n, 16, y, iw, '▪ ' + wtxt, { size: Theme.fs.small, color: Theme.bad });
                    y += 4;
                }
            }
            {
                y += 8;
                const more = rep.advisors.length - advisors.length;
                const cap = brief ? `完整报告（${rep.lines.length} 项指标${more > 0 ? `、${rep.advisors.length} 条意见` : ''}）▾` : '收起完整报告 ▴';
                button(n, 16, y, iw, 34, cap, () => { ui.selection.fullReport = !ui.selection.fullReport; ui.renderCenter(); }, { kind: 'paper', size: Theme.fs.small });
                y += 34;
            }
        }
        y += 14;
        sh.finish(y);
        const reportH = y;
        let leftBottom = 12 + y;

        /* 右：待批公文 */
        let ry = 12;
        const pend = gm.pendingEventDefs();
        const fsh = sheet(c, rx, ry, rightW, 'folder');
        const fn = fsh.node;
        let fy = 14;
        text(fn, 14, fy, '待批公文', { size: Theme.fs.h3, color: Theme.paper, bold: true });
        text(fn, 14, fy + 3, pend.length > 0 ? `${pend.length} 份` : '已清空', { size: Theme.fs.small, color: pend.length > 0 ? Theme.badOnDark : Theme.goodOnDark, width: rightW - 28, align: 'right', wrap: false });
        fy += 34;
        if (pend.length === 0) {
            fy = para(fn, 14, fy, rightW - 28, s.phase === 'playing' ? '本月公文均已批示。可前往“政策制定”推行改革，或结束本月。' : '执政已经结束。', { size: Theme.fs.small, color: Theme.textOnDark });
            fy += 10;
        }
        for (const { pending, def } of pend) {
            const card = sheet(fn, 10, fy, rightW - 20);
            const cn = card.node;
            if (pending === pend[0].pending) ui.guide.anchor('office.firstDoc', cn);
            const cw = rightW - 20 - 24;
            let cy = 10;
            const st = stamp(cn, 12, cy, def.category, Theme.red);
            stamp(cn, 12 + st.boxW + 6, cy, ORIGIN_NAMES[pending.origin] || pending.origin, def.priority === 'crisis' || pending.origin === 'crisis' ? Theme.red : Theme.textInkDim);
            cy += st.h + 8;
            const tt = text(cn, 12, cy, def.title, { size: Theme.fs.h3, color: Theme.textInk, bold: true, width: cw });
            cy += tt.h + 4;
            const desc = localize(gm.ctx.events.describe(def));
            const short = isEnglish()
                ? (desc.length > 105 ? desc.slice(0, 102).replace(/\s+\S*$/, '') + '…' : desc)
                : desc.length > 42 ? desc.substring(0, 40) + '……' : desc;
            cy = para(cn, 12, cy, cw, short, { size: Theme.fs.small, color: Theme.textInkDim });
            cy += 8;
            button(cn, 12, cy, cw, 34, '批  阅', () => ui.openEvent(pending.uid), { kind: 'stamp', size: Theme.fs.body });
            cy += 44;
            card.finish(cy);
            fy += cy + 10;
        }
        fy += 4;
        fsh.finish(fy);
        ry += fy + 14;

        /* 右：本月已作决定 */
        const ta = s.turnActions;
        if (ta.decisions.length > 0 || ta.enacted.length > 0 || ta.revoked.length > 0) {
            const dsh = sheet(c, rx, ry, rightW);
            const dn = dsh.node;
            let dy = 14;
            dy = sectionTitle(dn, 14, dy, rightW - 28, '本月已作决定');
            for (const dec of ta.decisions) {
                dy = para(dn, 14, dy, rightW - 28, `▪ ${dec.title}：${dec.optionText}`, { size: Theme.fs.small });
                dy += 4;
            }
            for (const id of ta.enacted) {
                dy = para(dn, 14, dy, rightW - 28, `▪ 推行政策「${gm.scenario.policyMap[id].name}」`, { size: Theme.fs.small, color: Theme.good });
                dy += 4;
            }
            for (const id of ta.revoked) {
                dy = para(dn, 14, dy, rightW - 28, `▪ 撤销政策「${gm.scenario.policyMap[id].name}」`, { size: Theme.fs.small, color: Theme.bad });
                dy += 4;
            }
            dy += 10;
            dsh.finish(dy);
            ry += dy + 14;
        }

        // 单栏：国情报告排在待批公文与本月决定之后
        if (single) {
            sh.node.setPosition(lx, -ry, 0);
            ry += reportH + 14;
            leftBottom = 0;
        }

        /* 右：最新报纸 */
        const paper = s.newspapers[s.newspapers.length - 1];
        if (paper) {
            const nsh = sheet(c, rx, ry, rightW);
            const nn = nsh.node;
            let ny = 12;
            text(nn, 14, ny, `《${paper.masthead}》 ${paper.year}年${paper.month}月号`, { size: Theme.fs.tiny, color: Theme.textInkDim, width: rightW - 28, wrap: false });
            ny += 20;
            ny = para(nn, 14, ny, rightW - 28, paper.headline.headline, { size: Theme.fs.h3, bold: true });
            ny += 8;
            button(nn, 14, ny, rightW - 28, 30, '阅读全文', () => { ui.selection.newsTurn = paper.turn; ui.openView('news'); }, { kind: 'paper', size: Theme.fs.small });
            ny += 42;
            nsh.finish(ny);
            ry += ny + 14;
        }

        sv.setContentHeight(Math.max(leftBottom, ry) + 16);
    }
}

function keyForLabel(label: string): string {
    const def = INDICATORS.find(d => d.name === label);
    return def ? def.key : '';
}
