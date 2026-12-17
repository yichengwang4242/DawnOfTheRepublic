/**
 * 共和国的黎明 · 桌面版外壳（Electron）
 *
 * - 游戏本体是 Cocos 的网页版构建（build/web-mobile），打包时复制到 desktop/game；
 * - 通过自定义协议 app://dawn/ 提供文件（网页版需要 fetch 读取资源，file:// 不行），
 *   存档（localStorage）随这个固定来源保存在系统的应用数据目录里；
 * - 记住窗口位置、大小和全屏状态；Mac 上使用原生菜单（中文）和深色标题栏。
 *
 * 调试：设置环境变量 DOTR_DEV=1 后启动，菜单里会出现“重新载入”和“开发者工具”。
 */
'use strict';

const { app, BrowserWindow, Menu, protocol, screen, nativeTheme, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const GAME_DIR = path.join(__dirname, 'game');
const SCHEME = 'app';
const HOST = 'dawn';
const START_URL = `${SCHEME}://${HOST}/index.html`;
const DEV = process.env.DOTR_DEV === '1';
const TITLE = '共和国的黎明·内阁版';
/** 与游戏的“办公桌”底色一致，避免启动时白屏闪烁 */
const BG = '#141311';
/** 桌面布局按 1280×720 设计；再小文字会过小 */
const MIN_W = 1024;
const MIN_H = 640;

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.wasm': 'application/wasm',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg',
    '.wav': 'audio/wav',
    '.bin': 'application/octet-stream',
    '.cconb': 'application/octet-stream',
};

protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } },
]);

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => {
        const w = BrowserWindow.getAllWindows()[0];
        if (w) {
            if (w.isMinimized()) w.restore();
            w.focus();
        }
    });
    app.whenReady().then(start);
}

/* ---------------- 文件服务 ---------------- */

async function serve(request) {
    const url = new URL(request.url);
    if (url.host !== HOST) return new Response('Not found', { status: 404 });
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(GAME_DIR, rel));
    if (!file.startsWith(GAME_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
    try {
        const data = await fs.promises.readFile(file);
        const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
        return new Response(data, { headers: { 'content-type': type, 'cache-control': 'no-cache' } });
    } catch (e) {
        return new Response('Not found', { status: 404 });
    }
}

/* ---------------- 窗口位置记忆 ---------------- */

const statePath = () => path.join(app.getPath('userData'), 'window-state.json');

function loadWindowState() {
    const wa = screen.getPrimaryDisplay().workArea;
    // 默认：占可用区域的大部分（小屏 Mac 上界面才不会缩得太小），最宽 1600，居中；
    // 不强求比例：桌面布局会按窗口比例向两侧或上下扩展
    const width = Math.min(1600, Math.round(wa.width * 0.94));
    const height = Math.min(Math.round(width * 0.66), Math.round(wa.height * 0.94));
    const def = {
        width: Math.max(MIN_W, width),
        height: Math.max(MIN_H, height),
        x: undefined,
        y: undefined,
        fullscreen: false,
    };
    try {
        const s = JSON.parse(fs.readFileSync(statePath(), 'utf8'));
        if (!(s.width >= MIN_W && s.height >= MIN_H)) return def;
        // 上次所在的显示器已经拔掉时，回到默认位置
        if (typeof s.x === 'number' && typeof s.y === 'number') {
            const d = screen.getDisplayMatching({ x: s.x, y: s.y, width: s.width, height: s.height });
            const b = d.workArea;
            const visible = s.x < b.x + b.width - 100 && s.x + s.width > b.x + 100 && s.y >= b.y - 10 && s.y < b.y + b.height - 100;
            if (!visible) return { ...def, width: s.width, height: s.height, fullscreen: !!s.fullscreen };
        }
        return { width: s.width, height: s.height, x: s.x, y: s.y, fullscreen: !!s.fullscreen };
    } catch (e) {
        return def;
    }
}

function saveWindowState(win) {
    try {
        const fullscreen = win.isFullScreen();
        const b = win.getNormalBounds();
        fs.writeFileSync(statePath(), JSON.stringify({ x: b.x, y: b.y, width: b.width, height: b.height, fullscreen }));
    } catch (e) {
        /* 写不进去就算了，下次用默认大小 */
    }
}

/* ---------------- 菜单 ---------------- */

function buildMenu() {
    const isMac = process.platform === 'darwin';
    const template = [];
    if (isMac) {
        template.push({
            label: app.name,
            submenu: [
                { role: 'about', label: `关于${TITLE} / About` },
                { type: 'separator' },
                { role: 'hide', label: `隐藏${TITLE} / Hide` },
                { role: 'hideOthers', label: '隐藏其他 / Hide Others' },
                { role: 'unhide', label: '全部显示 / Show All' },
                { type: 'separator' },
                { role: 'quit', label: `退出${TITLE} / Quit` },
            ],
        });
    } else {
        template.push({ label: '游戏 / Game', submenu: [{ role: 'quit', label: '退出 / Quit' }] });
    }
    const viewMenu = [{ role: 'togglefullscreen', label: '切换全屏 / Toggle Full Screen' }];
    if (DEV) {
        viewMenu.push({ type: 'separator' }, { role: 'reload', label: '重新载入 / Reload' }, { role: 'toggleDevTools', label: '开发者工具 / Developer Tools' });
    }
    template.push({ label: '显示 / View', submenu: viewMenu });
    template.push({
        label: '窗口 / Window',
        submenu: [
            { role: 'minimize', label: '最小化 / Minimize' },
            ...(isMac ? [{ role: 'zoom', label: '缩放 / Zoom' }] : []),
            { type: 'separator' },
            { role: 'close', label: '关闭窗口 / Close Window' },
        ],
    });
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------------- 启动 ---------------- */

function start() {
    nativeTheme.themeSource = 'dark';
    app.setAboutPanelOptions({
        applicationName: TITLE,
        applicationVersion: app.getVersion(),
        copyright: '原创历史政治模拟。人物与事件经过简化与虚构处理。',
    });
    protocol.handle(SCHEME, serve);
    buildMenu();

    const st = loadWindowState();
    const win = new BrowserWindow({
        title: TITLE,
        x: st.x,
        y: st.y,
        width: st.width,
        height: st.height,
        minWidth: MIN_W,
        minHeight: MIN_H,
        show: false,
        backgroundColor: BG,
        autoHideMenuBar: process.platform !== 'darwin',
        webPreferences: {
            contextIsolation: true,
            sandbox: true,
            nodeIntegration: false,
            spellcheck: false,
            devTools: DEV,
        },
    });
    if (st.fullscreen) win.setFullScreen(true);

    // 窗口标题固定为游戏名，不跟随网页的 <title>
    win.on('page-title-updated', e => e.preventDefault());
    win.once('ready-to-show', () => win.show());
    win.on('close', () => saveWindowState(win));

    // 不允许跳转到别的页面；外部链接交给系统浏览器
    win.webContents.on('will-navigate', (e, url) => {
        if (!url.startsWith(`${SCHEME}://${HOST}/`)) e.preventDefault();
    });
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (/^https?:\/\//.test(url)) shell.openExternal(url);
        return { action: 'deny' };
    });

    win.loadURL(START_URL);
}

// 游戏只有一个窗口：关掉就退出（Mac 上也一样）
app.on('window-all-closed', () => app.quit());
