// The simulation and saves always use canonical scenario text. Localize only at display time.
import { english } from './English';

export const LANGUAGE_KEY = 'dotr.language';
let active = false;
let scope = '';
const cache = new Map<string, string>();
/** Each scenario's own English (resources/scenarios/<id>/english.json), registered when that scenario is loaded. */
const catalogs: Record<string, Record<string, string>> = Object.create(null);
export function setEnglish(value: boolean): void { active = value; cache.clear(); }
export function isEnglish(): boolean { return active; }
export function languageButton(): string { return active ? '简体中文' : 'English'; }
/** The same Chinese word can need different English in different scenarios (国会: Reichstag / National Assembly). */
export function setLocaleScenario(id: string): void { if (scope !== id) { scope = id; reset(); } }
export function hasEnglish(id: string): boolean { return !!catalogs[id]; }
/** Add a scenario's English. Its entries take precedence over the shared table while that scenario is open. */
export function registerEnglish(id: string, entries: Record<string, string>): void {
    catalogs[id] = entries;
    if (id === scope) reset();
}
/** The lookup tables cover the shared entries and the open scenario's, so both changes rebuild them. */
function reset(): void { cache.clear(); templates = null; starts = null; }

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const has = (o: Record<string, string> | undefined, k: string) => !!o && Object.prototype.hasOwnProperty.call(o, k);
function exact(s: string): string | undefined {
    const sc = catalogs[scope];
    if (has(sc, s)) return sc[s];
    if (has(english, s)) return english[s];
    return undefined;
}

// Catalog entries with {placeholders} (scenario templates such as "…约{challenger}的选票") match the
// filled-in text as a whole sentence, so English word order comes from the translation, not the source.
interface Template { re: RegExp; names: string[]; probe: string; key: string; monthNames: string[]; }
let templates: { byFirst: Record<string, Template[]>; wild: Template[] } | null = null;
function compile(key: string): Template | null {
    const parts = key.split(/\{([\w.]+)\}/);
    if (parts.length < 3) return null;
    const lits = parts.filter((_, i) => i % 2 === 0);
    // Two placeholders side by side, or almost no fixed text, would match too much.
    if (lits.slice(1, -1).some(l => !l) || lits.join('').replace(/[^一-龥]/g, '').length < 2) return null;
    const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // "{a}年{b}月" is a date: a is the year, b the month, shown in English as "Mar 1919".
    const yearNames: string[] = [], monthNames: string[] = [];
    for (const m of key.match(/\{[\w.]+\}年\{[\w.]+\}月/g) || []) {
        const [y, mo] = m.match(/[\w.]+/g)!;
        yearNames.push(y); monthNames.push(mo);
    }
    const group = (n: string) => yearNames.indexOf(n) >= 0 ? '(\\d{4})' : monthNames.indexOf(n) >= 0 ? '(1[0-2]|[1-9])' : '([\\s\\S]+?)';
    const re = new RegExp('^' + parts.map((p, i) => i % 2 ? group(p) : esc(p)).join('') + '$');
    const probe = lits.reduce((a, b) => b.length > a.length ? b : a, '');
    return { re, names: parts.filter((_, i) => i % 2 === 1), probe, key, monthNames };
}
// Templates with more fixed text are tried first, so the most specific one wins.
function fixed(key: string): number { return key.replace(/\{[\w.]+\}/g, '').length; }

function allKeys(): string[] { return Array.from(new Set([...Object.keys(english), ...Object.keys(catalogs[scope] || {})])); }

function buildTemplates() {
    templates = { byFirst: Object.create(null), wild: [] };
    for (const key of allKeys()) {
        if (key.indexOf('{') < 0) continue;
        const t = compile(key);
        if (!t) continue;
        if (key[0] === '{') templates.wild.push(t);
        else (templates.byFirst[key[0]] || (templates.byFirst[key[0]] = [])).push(t);
    }
    // Longer templates are more specific.
    for (const list of [templates.wild, ...Object.keys(templates.byFirst).map(c => templates!.byFirst[c])]) list.sort((a, b) => fixed(b.key) - fixed(a.key));
}
// A count of 1 takes the singular: "1 more months" → "1 more month".
function singular(s: string): string {
    return s.replace(/(^|[^\d.,])1 (more )?(month|turn|year|item|brief|reform|day|week|point|time|seat)s\b/g, '$11 $2$3');
}

function template(s: string): string | undefined {
    if (!templates) buildTemplates();
    for (const list of [templates!.byFirst[s[0]], templates!.wild]) {
        if (!list) continue;
        for (const t of list) {
            if (s.indexOf(t.probe) < 0) continue;
            const m = t.re.exec(s);
            if (!m) continue;
            const out = exact(t.key)!;
            // A value that runs past a line break or a " · " belongs to several parts. Only the last word of the
            // English line may hold it; anywhere else the parts would be woven together, so they are split instead.
            if (t.names.some((n, i) => /\n|[ 　]·[ 　]|　/.test(m[i + 1]) && !out.endsWith('{' + n + '}'))) continue;
            const vals: Record<string, string> = {};
            t.names.forEach((n, i) => { vals[n] = t.monthNames.indexOf(n) >= 0 ? months[+m[i + 1] - 1] : localize(m[i + 1]); });
            // A value that does not translate cleanly means this template was the wrong match.
            if (t.names.some(n => /[一-龥]/.test(vals[n]))) continue;
            return singular(out.replace(/\{([\w.]+)\}/g, (all, n) => vals[n] ?? all));
        }
    }
    return undefined;
}

let starts: Record<string, string[]> | null = null;
function fragmentKeys(c: string): string[] | undefined {
    if (!starts) {
        starts = Object.create(null);
        for (const key of allKeys().sort((a, b) => b.length - a.length)) {
            (starts![key[0]] || (starts![key[0]] = [])).push(key);
        }
    }
    return starts![c];
}

function whole(s: string): string | undefined {
    return exact(s) ?? template(s);
}

export function localize(source: string): string {
    if (!active || source === '简体中文' || !source || !/[一-龥]/.test(source)) return source;
    const key = scope + '\u0000' + source;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const out = translate(source);
    if (cache.size > 4000) cache.clear();
    cache.set(key, out);
    return out;
}

function translate(source: string): string {
    const w = whole(source);
    if (w !== undefined) return w;
    const lead = /^\s*/.exec(source)![0], trail = /\s*$/.exec(source)![0];
    if (lead || trail) {
        const inner = whole(source.trim());
        if (inner !== undefined) return lead + inner + trail;
    }
    // A leading mark the code adds ("□ ", "! ", "• ") or a trailing arrow (" ▾"): translate the text between.
    const marks = /^([^一-龥A-Za-z0-9“「『《（(]+)?([\s\S]*?)([\s▾▴›]+)?$/.exec(source)!;
    if ((marks[1] || marks[3]) && marks[2]) return (marks[1] || '') + localize(marks[2]) + (marks[3] || '');
    // Text the code wraps in quotes or brackets: translate what is inside.
    const wrap = /^([“「『《（])([\s\S]+)([”」』》）])$/.exec(source);
    if (wrap && '“「『《（'.indexOf(wrap[1]) === '”」』》）'.indexOf(wrap[3])) {
        const inner = localize(wrap[2]);
        return wrap[1] === '（' ? '(' + inner + ')' : '“' + inner + '”';
    }
    // Text assembled from several catalog entries: translate line by line, then sentence by sentence.
    if (source.indexOf('\n') >= 0) return source.split('\n').map(l => localize(l)).join('\n');
    // Parts the code joins with " · " or a full-width space: translate each part.
    if (/[ 　]·[ 　]|　/.test(source)) {
        // A label the catalog keeps with its spacing ("诉求　" → "Demands: ") goes first.
        const gap = source.indexOf('　');
        const label = gap > 0 ? exact(source.slice(0, gap + 1)) : undefined;
        if (label !== undefined && /\S\s*$/.test(label)) return label + localize(source.slice(gap + 1).trim());
        const parts = source.split(/[ 　]+·[ 　]+|　+/).map(p => p.trim()).filter(Boolean);
        if (parts.length > 1) return parts.map(p => localize(p)).join(' · ');
    }
    // "标签：正文" — a translated label followed by its own sentence(s).
    const colon = source.indexOf('：');
    if (colon > 0 && colon < 24) {
        const head = source.slice(0, colon), rest = source.slice(colon + 1).trim();
        const label = exact(head) ?? exact(head + '：')?.replace(/[:：]\s*$/, '') ?? template(head);
        if (label !== undefined) return label + ': ' + localize(rest);
        const body = whole(rest);
        if (body !== undefined) return stitch(head) + ': ' + body;
    }
    // A list of changes, "政治资本 -3，农民支持度 +2.0": translate each name on its own, then its amount.
    const changes = source.split(/[，　]/);
    if (changes.every(c => /^\S+ [+-]/.test(c)))
        return changes.map(c => { const at = c.indexOf(' '); return localize(c.slice(0, at)) + ' ' + localize(c.slice(at + 1)); }).join(', ');
    const sentences = source.match(/[^。！？]+[。！？]+|[^。！？]+$/g);
    if (sentences && sentences.length > 1) return sentences.map(p => localize(p.trim())).filter(Boolean).join(' ');
    return stitch(source);
}

// Last resort: join translated fragments, dates and amounts without changing the numbers.
function stitch(source: string): string {
    source = source.replace(/第\s*(\d+(?:\s*\/\s*\d+)?)\s*回合/g, ' Turn $1 ');
    let out = '';
    for (let i = 0; i < source.length;) {
        const c = source[i];
        if (/\d/.test(c)) {
            const date = /^(\d{4})年(1[012]|[1-9])月/.exec(source.slice(i));
            if (date) {
                out += ' ' + months[+date[2]-1] + ' ' + date[1] + ' ';
                i += date[0].length;
                continue;
            }
            const amount = /^(\d+(?:\.\d+)?) ?(万亿|亿|万)?(美元)?/.exec(source.slice(i));
            if (amount && (amount[2] || amount[3])) {
                let num = amount[1];
                if (amount[2]) {
                    const v = +amount[1] * (amount[2] === '万亿' ? 1e12 : amount[2] === '亿' ? 1e8 : 1e4);
                    const scale = v >= 1e12 ? 1e12 : v >= 1e9 ? 1e9 : v >= 1e6 ? 1e6 : 1e3;
                    num = Number((v / scale).toFixed(6)) + (scale === 1e12 ? 'T' : scale === 1e9 ? 'B' : scale === 1e6 ? 'M' : 'K');
                }
                // Dollar amounts read as "$2.1M"; other currencies keep their word ("40M francs").
                out += (amount[3] ? '$' + num : num) + ' ';
                i += amount[0].length;
                continue;
            }
        }
        const sc = catalogs[scope];
        const key = fragmentKeys(c)?.find(k => source.startsWith(k, i));
        if (key) {
            out += ' ' + (has(sc, key) ? sc[key] : english[key]) + ' ';
            i += key.length;
        } else {
            out += c;
            i++;
        }
    }
    return singular(out.replace(/[，、]/g, ', ').replace(/。/g, '. ').replace(/：/g, ': ')
        .replace(/[「《【（]/g, ' (').replace(/[」》】）]/g, ') ')
        .replace(/[ \t　]+/g, ' ').replace(/ +([),.:!?%])/g, '$1').replace(/\( +/g, '(')
        .replace(/ *\n */g, '\n').trim());
}
