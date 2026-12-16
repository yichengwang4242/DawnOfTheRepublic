/**
 * 打包桌面版：node build.cjs [平台=darwin] [架构=arm64]
 *   平台：darwin（Mac）、win32（Windows）；架构：arm64、x64
 *
 * 步骤：把 ../build/web-mobile（先用 Cocos 构建网页版）复制到 ./game，
 * 再用 @electron/packager 打成 out/共和国的黎明-<平台>-<架构>/。
 * 第一次打某个平台时会从 Electron 官方 GitHub 发布页下载该平台的运行时（100 多 MB），之后走缓存。
 */
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { packager } = require('@electron/packager');

const pkg = require('./package.json');
const ELECTRON_VERSION = pkg.config.electronVersion;

async function main() {
    const [platform = 'darwin', arch = 'arm64'] = process.argv.slice(2);
    const root = __dirname;
    const web = path.join(root, '..', 'build', 'web-mobile');
    if (!fs.existsSync(path.join(web, 'index.html'))) {
        console.error('没有找到 build/web-mobile：请先用 Cocos 构建网页版（见 README“命令行构建”）。');
        process.exit(1);
    }
    const game = path.join(root, 'game');
    fs.rmSync(game, { recursive: true, force: true });
    fs.cpSync(web, game, { recursive: true, filter: src => !src.endsWith('.DS_Store') });

    const iconBase = path.join(root, 'icon', 'icon');
    const iconFile = platform === 'darwin' ? iconBase + '.icns' : platform === 'win32' ? iconBase + '.ico' : null;
    const icon = iconFile && fs.existsSync(iconFile) ? iconBase : undefined;
    if (!icon) console.warn('[提示] 没有找到图标文件，将使用 Electron 默认图标。可先运行 node make-icon.cjs。');

    const out = await packager({
        electronZipDir: process.env.ELECTRON_ZIP_DIR || undefined,
        dir: root,
        out: path.join(root, 'out'),
        overwrite: true,
        platform,
        arch,
        electronVersion: ELECTRON_VERSION,
        name: pkg.productName,
        executableName: 'DawnOfTheRepublic',
        appVersion: pkg.version,
        buildVersion: pkg.version,
        // 上架前换成你自己的反向域名
        appBundleId: 'com.dawnoftherepublic.cabinet',
        appCategoryType: 'public.app-category.simulation-games',
        appCopyright: '原创历史政治模拟',
        darwinDarkModeSupport: true,
        icon,
        asar: true,
        prune: true,
        ignore: [/^\/node_modules(\/|$)/, /^\/out(\/|$)/, /^\/icon(\/|$)/, /^\/\.runtime(\/|$)/, /^\/build\.cjs$/, /^\/make-icon\.cjs$/, /^\/README/],
        win32metadata: { FileDescription: pkg.productName, ProductName: pkg.productName },
    });
    for (const p of out) console.log('[完成] ' + path.relative(root, p));
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});
