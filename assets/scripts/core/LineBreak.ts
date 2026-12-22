/**
 * Line breaking for wrapped English labels.
 *
 * Cocos 3.8's own wrapper steps through Latin text one "word" at a time, where a word is a run of plain
 * letters, so “ ‘ ( and ’ are words of their own: a line can end on an opening quote, or split President’s
 * at the apostrophe. This breaks lines only at spaces, or right after a dash inside a word (“inflation—lead”,
 * “well-known”). Opening punctuation therefore stays with the word after it and closing punctuation with the
 * word before it. UIKit assigns the result with explicit \n, so the engine never has to break the lines again.
 *
 * Pure: the caller supplies the width measure, so this can run (and be tested) without a canvas.
 */
export type MeasureText = (s: string) => number;

/** Characters that open a phrase: on their own between spaces they join the word after them. */
const OPENERS = '“‘([{«‹„¿¡';
/** Characters that close a phrase or a sentence: they never start a line. */
const CLOSERS = '”’)]}»›,.;:!?%…';
const WORDISH = /[A-Za-z0-9\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;
const LETTER = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;
/** Chinese, Japanese and Korean text, and full-width forms: these keep the engine's own wrapping. */
const CJK = /[\u2E80-\u303F\u3040-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF]/;

/** Does this text need breaking here (English, no CJK characters)? */
export function canBreakLatin(text: string): boolean {
    return !CJK.test(text);
}

/** A piece of a paragraph between two break opportunities, with the text that joins it to the piece before. */
interface Piece { sep: string; text: string }

/** Split one word (no spaces) after its inner dashes: “inflation—lead” → “inflation—” + “lead”. */
function splitAtDashes(word: string): string[] {
    const out: string[] = [];
    let start = 0;
    for (let i = 1; i < word.length - 1; i++) {
        const c = word[i], prev = word[i - 1], next = word[i + 1];
        const em = c === '—' && (WORDISH.test(next) || OPENERS.indexOf(next) >= 0);
        const short = (c === '-' || c === '–') && LETTER.test(prev) && LETTER.test(next);
        if (em || short) {
            out.push(word.slice(start, i + 1));
            start = i + 1;
        }
    }
    out.push(word.slice(start));
    return out;
}

/** The paragraph as pieces that a line may break between. */
function pieces(para: string): Piece[] {
    const lead = /^[ \t]*/.exec(para)![0];
    const words = para.slice(lead.length).split(/([ \t]+)/);
    const out: Piece[] = [];
    // A run of punctuation without letters or digits does not start a line: an opener (“ or ( alone)
    // goes with the next word, anything else (”, —, ·, ▾) with the word before.
    let glueNext = false;
    for (let i = 0; i < words.length; i += 2) {
        const word = words[i];
        if (!word) continue;
        const sep = out.length ? words[i - 1] : '';
        const bare = !WORDISH.test(word);
        const opener = bare && [...word].every(ch => OPENERS.indexOf(ch) >= 0);
        const parts = splitAtDashes(word);
        parts.forEach((p, k) => {
            const join = k === 0 ? sep : '';
            if (out.length && (glueNext || (k === 0 && bare && !opener))) out[out.length - 1].text += join + p;
            else out.push({ sep: join, text: p });
            glueNext = false;
        });
        if (opener) glueNext = true;
    }
    if (out.length) out[0].text = lead + out[0].text;
    return out;
}

/** Break a piece wider than a whole line between characters (a long compound with no space in it). */
function hardBreak(text: string, maxWidth: number, measure: MeasureText): string[] {
    const lines: string[] = [];
    let line = '';
    for (const ch of Array.from(text)) {
        if (line && measure(line + ch) > maxWidth) {
            // Even here, closing punctuation does not start the next line and an opener does not end this one.
            const kept = Array.from(line);
            let moved = ch;
            while (kept.length > 1 && CLOSERS.indexOf(moved[0]) >= 0) moved = kept.pop()! + moved;
            while (kept.length > 1 && OPENERS.indexOf(kept[kept.length - 1]) >= 0) moved = kept.pop()! + moved;
            lines.push(kept.join(''));
            line = moved;
        } else line += ch;
    }
    lines.push(line);
    return lines;
}

function breakParagraph(para: string, maxWidth: number, measure: MeasureText): string[] {
    if (!para || measure(para) <= maxWidth) return [para];
    const lines: string[] = [];
    let line = '';
    for (const p of pieces(para)) {
        if (line) {
            const joined = line + p.sep + p.text;
            if (measure(joined) <= maxWidth) { line = joined; continue; }
            lines.push(line);
        }
        line = p.text;
        if (measure(line) > maxWidth) {
            const parts = hardBreak(line, maxWidth, measure);
            line = parts.pop()!;
            for (const q of parts) lines.push(q);
        }
    }
    if (line || !lines.length) lines.push(line);
    return lines;
}

/**
 * Break English text into lines no wider than maxWidth, as one string with \n between lines.
 * Existing line breaks are kept. Returns null for text with CJK characters, which keeps engine wrapping.
 */
export function breakLatinLines(text: string, maxWidth: number, measure: MeasureText): string | null {
    if (!canBreakLatin(text) || !(maxWidth > 0)) return null;
    return text.split('\n').map(p => breakParagraph(p, maxWidth, measure).join('\n')).join('\n');
}
