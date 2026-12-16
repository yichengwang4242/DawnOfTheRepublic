/**
 * Cocos Creator 3.8 的网页版引擎把 devicePixelRatio 限制在 2（pal/screen-adapter/web），
 * 而多数手机是 3 倍屏：画面先按 2 倍渲染再被浏览器放大 1.5 倍，文字和线条发虚。
 * 本脚本把构建产物中的上限改为 3。微信小游戏版引擎没有这个限制，不需要处理。
 *
 * 用法：node tools/patch-web-dpr.cjs [构建目录，默认 build/web-mobile]
 * 构建扩展 extensions/sharp-web 会在每次网页构建后自动调用本脚本。重复运行没有副作用。
 */
const fs = require('fs');
const path = require('path');

const MAX_DPR = 3;
// 压缩版：Math.min(null!==(t=window.devicePixelRatio)&&void 0!==t?t:1,2)
// 调试版：Math.min(window.devicePixelRatio ?? 1, 2) 或 Babel 展开后的等价写法
const PATTERN = /Math\.min\(([^;{}]{0,80}?window\.devicePixelRatio[^;{}]{0,80}?),\s*(\d(?:\.\d+)?)\)/g;

function listJs(dir) {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) out.push(...listJs(p));
        else if (ent.name.endsWith('.js')) out.push(p);
    }
    return out;
}

function patchDir(dir) {
    const engineDir = path.join(dir, 'cocos-js');
    if (!fs.existsSync(engineDir)) return { patched: 0, already: 0, files: [], error: '找不到 ' + engineDir };
    let patched = 0;
    let already = 0;
    const files = [];
    for (const file of listJs(engineDir)) {
        const src = fs.readFileSync(file, 'utf8');
        if (src.indexOf('window.devicePixelRatio') < 0) continue;
        let changed = false;
        const next = src.replace(PATTERN, (m, expr, cap) => {
            if (Number(cap) >= MAX_DPR) { already++; return m; }
            patched++;
            changed = true;
            return 'Math.min(' + expr + ',' + MAX_DPR + ')';
        });
        if (changed) {
            fs.writeFileSync(file, next);
            files.push(path.relative(dir, file));
        }
    }
    return { patched, already, files };
}

module.exports = { patchDir, MAX_DPR };

if (require.main === module) {
    const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build', 'web-mobile'));
    const r = patchDir(dir);
    if (r.error) { console.error('[patch-web-dpr] ' + r.error); process.exit(1); }
    if (r.patched === 0 && r.already === 0) {
        console.error('[patch-web-dpr] 没有找到像素密度上限的代码：引擎版本可能已变化，请检查 pal/screen-adapter/web。');
        process.exit(2);
    }
    console.log('[patch-web-dpr] 已改为 ' + MAX_DPR + ' 倍：' + r.patched + ' 处' + (r.already ? '（已处理过 ' + r.already + ' 处）' : '') + (r.files.length ? '，文件 ' + r.files.join(', ') : ''));
}
