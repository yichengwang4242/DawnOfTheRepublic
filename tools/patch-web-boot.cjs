/**
 * 网页版启动提示：Cocos 的网页模板在引擎下载、启动完成前只有一块空白画布，
 * 加载慢或出错时玩家只看到灰屏，也无从反馈。本脚本在构建产物中注入：
 *   - “正在加载……N 秒”的提示（玩家选了英文时显示 “Loading… N s”）；
 *   - 加载出错或超过 40 秒仍未进入游戏时，在屏幕上显示错误、浏览器型号和已加载的文件，便于截图反馈；
 *   - 游戏启动后（GameRoot.start 调用 window.__dotrBooted）提示自动移除。
 *
 * 用法：node tools/patch-web-boot.cjs [构建目录，默认 build/web-mobile]
 * 构建扩展 extensions/sharp-web 会在每次网页构建后自动调用本脚本。重复运行没有副作用。
 */
const fs = require('fs');
const path = require('path');

const MARK = 'dotr-boot';
const TIMEOUT_S = 40;

// 提示放在屏幕高度 68% 处：引擎的启动画面把 Cocos 标志放在 32%–51%，下面一行水印到约 57%，放在中间会与标志重叠
const SNIPPET = `
<div id="${MARK}" style="position:fixed;left:0;right:0;top:68%;z-index:10;padding:0 20px;text-align:center;color:#c9b48a;font:15px/1.7 serif;pointer-events:none;">正在加载……</div>
<script>
(function () {
  var el = document.getElementById('${MARK}');
  var t0 = Date.now();
  var done = false;
  // 与游戏内的语言设置（Locale.LANGUAGE_KEY）一致
  var en = false;
  try { en = localStorage.getItem('dotr.language') === 'en'; } catch (e) { /* 隐私模式可能禁用存储 */ }
  function L(zh, enText) { return en ? enText : zh; }
  if (en && el) el.innerHTML = 'Loading…';
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'; }); }
  function files() {
    var out = [];
    try {
      var list = performance.getEntriesByType('resource');
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        out.push(r.name.replace(location.origin, '') + '  ' + Math.round(r.duration) + 'ms  ' + Math.round((r.encodedBodySize || r.transferSize || 0) / 1024) + 'KB');
      }
    } catch (e) { /* 旧浏览器没有资源计时接口 */ }
    return out.slice(-14);
  }
  function report(title, detail) {
    if (done || !el) return;
    done = true;
    clearInterval(timer);
    el.style.top = '8%';
    el.style.textAlign = 'left';
    el.style.font = '12px/1.5 monospace';
    el.style.color = '#e8c9b8';
    el.style.wordBreak = 'break-all';
    el.style.pointerEvents = 'auto';
    el.innerHTML = '<div style="font:bold 16px/1.6 serif;color:#e8a08a">' + esc(title) + '</div>'
      + (detail ? esc(detail).slice(0, 600) + '<br><br>' : '<br>')
      + L('浏览器：', 'Browser: ') + esc(navigator.userAgent) + '<br><br>'
      + L('已加载的文件：', 'Files loaded:') + '<br>' + esc(files().join('\\n')).replace(/\\n/g, '<br>')
      + '<br><br><span style="font:14px/1.6 serif;color:#c9b48a">' + L('请截图发给开发者。', 'Please send a screenshot to the developer.') + '</span>';
  }
  var timer = setInterval(function () {
    var s = Math.round((Date.now() - t0) / 1000);
    if (s >= ${TIMEOUT_S}) report(L('加载超过 ${TIMEOUT_S} 秒仍未进入游戏', 'The game has not started after ${TIMEOUT_S} seconds'), '');
    else if (!done && el) el.innerHTML = L('正在加载……' + s + ' 秒', 'Loading… ' + s + ' s');
  }, 1000);
  window.__dotrBootError = function (err) {
    report(L('加载失败', 'Failed to load'), err && (err.stack || err.message) ? (err.message || '') + '\\n' + (err.stack || '') : String(err));
  };
  window.addEventListener('error', function (e) {
    var t = e && e.target;
    if (t && t !== window && (t.src || t.href)) report(L('文件加载失败', 'A file failed to load'), t.src || t.href);
    else report(L('脚本错误', 'Script error'), (e.message || '') + '  @ ' + (e.filename || '').replace(location.origin, '') + ':' + (e.lineno || ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) { window.__dotrBootError(e && e.reason); });
  window.__dotrBooted = function () {
    done = true;
    clearInterval(timer);
    if (el && el.parentNode) el.parentNode.removeChild(el);
  };
})();
</script>
`;

function patchDir(dir) {
    const htmlFile = path.join(dir, 'index.html');
    const jsFile = path.join(dir, 'index.js');
    if (!fs.existsSync(htmlFile)) return { error: '找不到 ' + htmlFile };
    let html = fs.readFileSync(htmlFile, 'utf8');
    let changed = 0;
    if (html.indexOf(MARK) < 0) {
        // 放在 polyfills 之前，这样连 SystemJS 本身加载失败也能报告
        const at = html.indexOf('<script');
        if (at < 0) return { error: 'index.html 中没有 <script>' };
        html = html.slice(0, at) + SNIPPET + '\n' + html.slice(at);
        changed++;
    }
    const importCatch = "System.import('./index.js').catch(function(err) { console.error(err); })";
    if (html.indexOf(importCatch) >= 0) {
        html = html.replace(importCatch, "System.import('./index.js').catch(function(err) { console.error(err); if (window.__dotrBootError) window.__dotrBootError(err); })");
        changed++;
    }
    fs.writeFileSync(htmlFile, html);
    if (fs.existsSync(jsFile)) {
        const js = fs.readFileSync(jsFile, 'utf8');
        // 引擎初始化失败（application.init / start 抛错）时也显示在屏幕上
        const next = js.replace(/\["catch"\]\(function \(err\) \{\s*console\.error\(err\);\s*\}\)/,
            '["catch"](function (err) {\n        console.error(err);\n        if (window.__dotrBootError) window.__dotrBootError(err);\n      })');
        if (next !== js) { fs.writeFileSync(jsFile, next); changed++; }
    }
    return { changed };
}

module.exports = { patchDir };

if (require.main === module) {
    const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'build', 'web-mobile'));
    const r = patchDir(dir);
    if (r.error) { console.error('[patch-web-boot] ' + r.error); process.exit(1); }
    console.log('[patch-web-boot] ' + (r.changed ? '已注入启动提示（' + r.changed + ' 处修改）' : '已是最新，无需修改'));
}
