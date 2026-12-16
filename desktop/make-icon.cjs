/**
 * 生成应用图标（占位，可替换成正式美术）：node make-icon.cjs
 *
 * 用 Electron 在隐藏窗口的 canvas 上画一个 1024×1024 的图标（暗绿底、铜色朝阳、地平线，不含文字，
 * 因此不涉及字体授权），存为 icon/icon-1024.png；在 Mac 上再用系统自带的 sips 与 iconutil 生成 icon.icns。
 * 需要的 Electron 运行时与 build.cjs 共用同一个下载缓存。
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { execFileSync, spawnSync } = require('node:child_process');

const ICON_DIR = path.join(__dirname, 'icon');
const PNG = path.join(ICON_DIR, 'icon-1024.png');

/* 在 Electron 里运行时：画图并退出 */
if (process.versions.electron) {
    const { app, BrowserWindow } = require('electron');
    app.whenReady().then(async () => {
        const win = new BrowserWindow({ show: false, width: 200, height: 200 });
        await win.loadURL('data:text/html,<canvas id=c width=1024 height=1024></canvas>');
        const dataUrl = await win.webContents.executeJavaScript(`(${draw.toString()})()`);
        fs.mkdirSync(ICON_DIR, { recursive: true });
        fs.writeFileSync(PNG, Buffer.from(dataUrl.split(',')[1], 'base64'));
        app.quit();
    });
} else {
    main();
}

/** 在页面里执行：画图标，返回 PNG 的 data URL */
function draw() {
    const c = document.getElementById('c');
    const g = c.getContext('2d');
    const round = (x, y, w, h, r) => {
        g.beginPath();
        g.moveTo(x + r, y);
        g.arcTo(x + w, y, x + w, y + h, r);
        g.arcTo(x + w, y + h, x, y + h, r);
        g.arcTo(x, y + h, x, y, r);
        g.arcTo(x, y, x + w, y, r);
        g.closePath();
    };
    // Mac 图标栅格：1024 画布中 824×824 的圆角方块
    const X = 100, Y = 100, S = 824, R = 185, HZ = 610;
    round(X, Y, S, S, R);
    g.save();
    g.clip();
    g.fillStyle = '#2e4536';
    g.fillRect(X, Y, S, S);
    // 朝阳（地平线以上的半圆）与光芒
    g.save();
    g.beginPath();
    g.rect(X, Y, S, HZ - Y);
    g.clip();
    g.fillStyle = '#a8703f';
    g.beginPath();
    g.arc(512, HZ, 170, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#e6d9b8';
    g.lineWidth = 22;
    g.lineCap = 'butt';
    for (let i = 0; i < 9; i++) {
        const a = Math.PI + (Math.PI * (i + 0.5)) / 9;
        g.beginPath();
        g.moveTo(512 + Math.cos(a) * 215, HZ + Math.sin(a) * 215);
        g.lineTo(512 + Math.cos(a) * (i % 2 ? 300 : 330), HZ + Math.sin(a) * (i % 2 ? 300 : 330));
        g.stroke();
    }
    g.restore();
    // 地平线以下：办公桌深色，一条暗红与两行“公文”横线
    g.fillStyle = '#1c1c1a';
    g.fillRect(X, HZ, S, Y + S - HZ);
    g.fillStyle = '#6b2621';
    g.fillRect(X, HZ, S, 26);
    g.fillStyle = '#e6d9b8';
    g.fillRect(X, HZ - 8, S, 12);
    g.globalAlpha = 0.55;
    g.fillRect(300, 715, 424, 14);
    g.fillRect(360, 770, 304, 14);
    g.globalAlpha = 1;
    g.restore();
    // 铜色内框
    g.strokeStyle = '#a8703f';
    g.lineWidth = 10;
    round(X + 34, Y + 34, S - 68, S - 68, R - 30);
    g.stroke();
    return c.toDataURL('image/png');
}

async function main() {
    const { downloadArtifact } = require('@electron/get');
    const version = require('./package.json').config.electronVersion;
    const zip = await downloadArtifact({ version, artifactName: 'electron', platform: process.platform, arch: process.arch });
    const rt = path.join(__dirname, '.runtime');
    const exe = process.platform === 'darwin'
        ? path.join(rt, 'Electron.app', 'Contents', 'MacOS', 'Electron')
        : path.join(rt, process.platform === 'win32' ? 'electron.exe' : 'electron');
    if (!fs.existsSync(exe)) {
        fs.rmSync(rt, { recursive: true, force: true });
        fs.mkdirSync(rt, { recursive: true });
        if (process.platform === 'darwin') execFileSync('ditto', ['-x', '-k', zip, rt]);
        else execFileSync('unzip', ['-q', zip, '-d', rt]);
    }
    const r = spawnSync(exe, [__filename], { stdio: 'inherit' });
    if (r.status !== 0 || !fs.existsSync(PNG)) throw new Error('图标绘制失败');
    console.log('[完成] icon/icon-1024.png');
    if (process.platform !== 'darwin') return;
    const set = path.join(ICON_DIR, 'icon.iconset');
    fs.rmSync(set, { recursive: true, force: true });
    fs.mkdirSync(set);
    for (const s of [16, 32, 128, 256, 512]) {
        execFileSync('sips', ['-z', String(s), String(s), PNG, '--out', path.join(set, `icon_${s}x${s}.png`)], { stdio: 'ignore' });
        execFileSync('sips', ['-z', String(s * 2), String(s * 2), PNG, '--out', path.join(set, `icon_${s}x${s}@2x.png`)], { stdio: 'ignore' });
    }
    execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(ICON_DIR, 'icon.icns')]);
    fs.rmSync(set, { recursive: true, force: true });
    console.log('[完成] icon/icon.icns');
}
