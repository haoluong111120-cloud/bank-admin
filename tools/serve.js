/* Máy chủ tĩnh nhỏ, có nén gzip cho HTML/CSS/JS/SVG. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(process.argv[2] || '.');
const PORT = Number(process.argv[3]) || 8088;

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.ico': 'image/x-icon'
};

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.json', '.svg']);

http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const file = path.resolve(ROOT, relative);

    if (!file.startsWith(ROOT)) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
    }

    fs.stat(file, (error, stats) => {
        if (error || !stats.isFile()) {
            res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
            res.end('Không tìm thấy tệp');
            return;
        }

        const ext = path.extname(file).toLowerCase();
        const headers = {
            'content-type': TYPES[ext] || 'application/octet-stream',
            'cache-control': 'no-cache'
        };

        const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
        if (COMPRESSIBLE.has(ext) && acceptsGzip) {
            headers['content-encoding'] = 'gzip';
            headers['vary'] = 'Accept-Encoding';
            res.writeHead(200, headers);
            fs.createReadStream(file).pipe(zlib.createGzip({ level: 6 })).pipe(res);
            return;
        }

        headers['content-length'] = stats.size;
        res.writeHead(200, headers);
        fs.createReadStream(file).pipe(res);
    });
}).listen(PORT, '0.0.0.0', () => {
    console.log(`Serving ${ROOT} at http://0.0.0.0:${PORT}`);
});
