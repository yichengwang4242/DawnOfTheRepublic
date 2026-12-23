import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakLatinLines } from '../assets/scripts/core/LineBreak';
import { english } from '../assets/scripts/core/English';
import { loadEnglish } from '../tools/nodeScenario';
import index from '../assets/resources/scenarios/index.json';

// A rough proportional font: narrow punctuation and i/l, wide m/w and dashes, 10 for the rest.
const narrow = 'il.,:;’‘\'!|() ', wide = 'mwMW—';
const measure = (s: string) => {
    let w = 0;
    for (const ch of s) w += narrow.indexOf(ch) >= 0 ? 4 : wide.indexOf(ch) >= 0 ? 15 : 10;
    return w;
};
const lines = (s: string, max: number) => breakLatinLines(s, max, measure)!.split('\n');

test('an opening quote stays with the word after it', () => {
    const headline = 'The Two Parties Form a “National Union” Government';
    // Wide enough for “…Form a “” but not for “National”, which is where the engine leaves “ on its own.
    const width = measure('The Two Parties Form a “') + 2;
    const out = lines(headline, width);
    assert.deepEqual(out, ['The Two Parties Form a', '“National Union”', 'Government']);
    assert.ok(out.every(l => measure(l) <= width));
});

test('no line ends on an opener or starts with closing punctuation, at any width', () => {
    const s = 'Tap “Budget and economy” to see why the President’s cabinet (and the Reichstag’s left) objects—again.';
    // From the widest word (“President’s”) up: narrower than that, a word has to be split anyway.
    for (let width = measure('President’s'); width <= 400; width += 7) {
        const out = lines(s, width);
        for (const l of out) {
            assert.doesNotMatch(l, /[“‘(]$/, `${width}: ${JSON.stringify(out)}`);
            assert.doesNotMatch(l, /^[’”),.;:!?]/, `${width}: ${JSON.stringify(out)}`);
        }
        // Never split a word at its apostrophe.
        assert.ok(out.some(l => /President’s/.test(l)), `${width}: ${JSON.stringify(out)}`);
        assert.ok(out.some(l => /Reichstag’s/.test(l)), `${width}: ${JSON.stringify(out)}`);
    }
});

test('punctuation standing alone joins its neighbour', () => {
    // A stray space after an opening quote, and a spaced dash: neither may start or end a line.
    assert.deepEqual(lines('alpha beta “ gamma delta', measure('“ gamma delta')), ['alpha beta', '“ gamma delta']);
    assert.deepEqual(lines('alpha beta — gamma', measure('alpha beta —')), ['alpha beta —', 'gamma']);
    assert.deepEqual(lines('Short · Jan 1919 · Turn 2', measure('1919 · Turn 2')), ['Short · Jan', '1919 · Turn 2']);
});

test('breaks after a dash inside a word, but not inside numbers', () => {
    assert.deepEqual(lines('blockade and inflation—lead the new republic', measure('blockade and inflation—le')), ['blockade and inflation—', 'lead the new republic']);
    assert.deepEqual(lines('a well-known fact', measure('known fact')), ['a well-', 'known fact']);
    // A minus sign or a range of numbers is not a break point.
    assert.deepEqual(lines('falls by -12 points', measure('-12 points')), ['falls by', '-12 points']);
    assert.deepEqual(lines('years 1919-1920 here', measure('years 1919-19')), ['years', '1919-1920', 'here']);
    // An em dash before closing punctuation stays put.
    assert.deepEqual(lines('he said “no—” and left', measure('he said “no—')), ['he said', '“no—” and', 'left']);
});

test('text that fits, existing line breaks and blank lines are kept', () => {
    assert.equal(breakLatinLines('Short line.', 500, measure), 'Short line.');
    assert.equal(breakLatinLines('  Indented line ', 500, measure), '  Indented line ');
    assert.equal(breakLatinLines('one two three\n\nfour five six', measure('one two') + 1, measure), 'one two\nthree\n\nfour\nfive six');
    assert.equal(breakLatinLines('', 100, measure), '');
});

test('a word wider than the line is broken between letters', () => {
    const out = lines('see Reichsverfassungsgerichtshof now', 100);
    assert.ok(out.every(l => measure(l) <= 100), JSON.stringify(out));
    assert.equal(out.join(''), 'seeReichsverfassungsgerichtshofnow');
});

test('CJK text and a missing width keep the engine wrapping', () => {
    assert.equal(breakLatinLines('魏玛共和国的“国民联合”政府', 100, measure), null);
    assert.equal(breakLatinLines('Mixed 中文 text', 100, measure), null);
    assert.equal(breakLatinLines('Fine text', 0, measure), null);
});

test('every English catalog string breaks cleanly at phone widths', () => {
    const values = new Set<string>(Object.values(english));
    for (const { id } of index.scenarios) for (const v of Object.values(loadEnglish(id))) values.add(v);
    let checked = 0;
    for (const s of values) {
        if (/[一-龥]/.test(s)) continue;
        for (const width of [120, 200, 330]) {
            const out = breakLatinLines(s, width, measure)!;
            const ls = out.split('\n');
            // Only whitespace at the breaks changes.
            assert.equal(out.replace(/\s+/g, ''), s.replace(/\s+/g, ''), s);
            for (let i = 0; i < ls.length; i++) {
                assert.ok(measure(ls[i]) <= width || !/\s/.test(ls[i].trim()) && Array.from(ls[i]).length === 1, `${width}: ${ls[i]}`);
                if (i < ls.length - 1) assert.doesNotMatch(ls[i], /[“‘(]$/, `${width}: ${s}`);
                if (i > 0 && ls[i - 1] !== '' && ls[i] !== '') assert.doesNotMatch(ls[i], /^[’”)]/, `${width}: ${s}`);
            }
            checked++;
        }
    }
    assert.ok(checked > 20000, String(checked));
});
