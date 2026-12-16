'use strict';
const path = require('path');

exports.onAfterBuild = async function (options, result) {
    const { patchDir } = require(path.join(__dirname, '..', '..', 'tools', 'patch-web-dpr.cjs'));
    const r = patchDir(result.dest);
    if (r.error || (r.patched === 0 && r.already === 0)) {
        console.warn('[sharp-web] 没有修改引擎的像素密度上限：' + (r.error || '找不到相关代码'));
    } else {
        console.log('[sharp-web] 像素密度上限已改为 3（' + r.patched + ' 处）');
    }
    // 启动提示：加载中显示秒数，出错或超时时把原因显示在屏幕上（见 tools/patch-web-boot.cjs）
    const boot = require(path.join(__dirname, '..', '..', 'tools', 'patch-web-boot.cjs')).patchDir(result.dest);
    if (boot.error) console.warn('[sharp-web] 没有注入启动提示：' + boot.error);
    else console.log('[sharp-web] 启动提示已注入（' + boot.changed + ' 处修改）');
};
