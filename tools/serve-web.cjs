/**
 * 试玩用的静态服务器（只依赖 Node 自带模块）。
 *   - HTTP/1.1，文本、脚本和 wasm 用 gzip 压缩传输：2.5 MB 的引擎约降到 0.6 MB，手机和微信里加载更快更稳；
 *   - 每个新客户端打印一次浏览器型号（可看出是不是微信内置浏览器、内核版本）；
 *   - 每个请求记录是否完整送达，中途被断开的标记为 ABORTED。
 *
 * 用法：node tools/serve-web.cjs [端口=8361] [地址=0.0.0.0] [目录=build/web-mobile]
 * 只监听你指定的地址；不要在公共网络上用 0.0.0.0。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const port = Number(process.argv[2]) || 8361;
const host = process.argv[3] || '0.0.0.0';
const root = path.resolve(process.argv[4] || path.join(__dirname, '..', 'build', 'web-mobile'));

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.wasm': 'application/wasm',
    '.bin': 'application/octet-stream',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.ttf': 'font/ttf',
    '.txt': 'text/plain; charset=utf-8',
};
const COMPRESS = new Set(['.html', '.js', '.json', '.css', '.wasm', '.bin', '.txt']);

/** 压缩结果按文件与修改时间缓存，重新构建后自动失效 */
const gzCache = new Map();
function gzipped(file, st) {
    const key = file + ':' + st.mtimeMs + ':' + st.size;
    let buf = gzCache.get(key);
    if (!buf) {
        buf = zlib.gzipSync(fs.readFileSync(file), { level: 6 });
        gzCache.set(key, buf);
    }
    return buf;
}

const clients = new Set();
function stamp() {
    return new Date().toTimeString().slice(0, 8);
}

const server = http.createServer((req, res) => {
    const t0 = Date.now();
    const ip = String(req.socket.remoteAddress || '').replace('::ffff:', '');
    const ua = req.headers['user-agent'] || '';
    if (!clients.has(ip + ua)) {
        clients.add(ip + ua);
        console.log(`${stamp()} [新客户端] ${ip}  ${ua}`);
    }
    let rel;
    try {
        rel = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    } catch (e) {
        res.writeHead(400).end();
        return;
    }
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.join(root, rel);
    if (file !== root && !file.startsWith(root + path.sep)) {
        res.writeHead(403).end();
        return;
    }
    fs.stat(file, (err, st) => {
        if (err || !st.isFile()) {
            res.writeHead(404).end();
            console.log(`${stamp()} 404 ${rel}`);
            return;
        }
        const ext = path.extname(file).toLowerCase();
        const useGz = COMPRESS.has(ext) && /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
        let body;
        try {
            body = useGz ? gzipped(file, st) : fs.readFileSync(file);
        } catch (e) {
            res.writeHead(500).end();
            console.log(`${stamp()} 500 ${rel} ${e.message}`);
            return;
        }
        const headers = {
            'Content-Type': TYPES[ext] || 'application/octet-stream',
            'Content-Length': body.length,
            'Cache-Control': 'no-cache',
        };
        if (useGz) {
            headers['Content-Encoding'] = 'gzip';
            headers['Vary'] = 'Accept-Encoding';
        }
        const w0 = req.socket.bytesWritten;
        let finished = false;
        res.on('finish', () => {
            finished = true;
            if (body.length > 200 * 1024) console.log(`${stamp()} 200 ${rel}  ${Math.round(body.length / 1024)}KB${useGz ? '(gzip)' : ''}  ${Date.now() - t0}ms`);
        });
        res.on('close', () => {
            if (!finished) {
                const sent = Math.max(0, req.socket.bytesWritten - w0);
                console.log(`${stamp()} ABORTED ${rel}  已发送 ${Math.round(sent / 1024)}/${Math.round(body.length / 1024)}KB  ${Date.now() - t0}ms  ${ip}`);
            }
        });
        res.writeHead(200, headers);
        if (req.method === 'HEAD') res.end();
        else res.end(body);
    });
});

server.keepAliveTimeout = 30000;
server.listen(port, host, () => {
    console.log(`[serve-web] ${root}`);
    console.log(`[serve-web] http://${host}:${port}/  （gzip 压缩，记录中断的请求）`);
});
