/* 정적 파일 서버. ES 모듈은 file:// 로 열 수 없어서 필요하다. 의존성 없음.
 *   node tools/serve.mjs            → http://localhost:<config.port>/
 *   node tools/serve.mjs --port 9000
 * 다른 도구들은 startServer()를 불러 빈 포트로 띄운다. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, 'game.config.json'), 'utf8'));

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.woff2': 'font/woff2',
};
const BLOCKED = new Set(['refs', 'critique', 'node_modules', '.git', '.claude']);

export function startServer(port = 0) {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const top = url.split('/').filter(Boolean)[0];
    // /ko /en /ja 는 언어만 다른 같은 화면
    let file = path.normalize(path.join(ROOT, url === '/' || /^\/(ko|en|ja)$/.test(url) ? 'index.html' : url));
    if (!file.startsWith(ROOT) || BLOCKED.has(top)) { res.writeHead(403).end(); return; }
    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) file = path.join(file, 'index.html');
      fs.readFile(file, (err2, buf) => {
        if (err2) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, {
          'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
          'cache-control': 'no-store',
        });
        res.end(buf);
      });
    });
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--port');
  const port = i > 0 ? Number(process.argv[i + 1]) : CONFIG.port;
  const { port: p } = await startServer(port);
  console.log(`http://localhost:${p}/   (멈추려면 Ctrl+C)`);
}
