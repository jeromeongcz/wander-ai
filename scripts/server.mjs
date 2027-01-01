import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handlePlan } from './codex-plan.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const production = process.argv.includes('--dist');
const base = production ? path.join(root, 'dist') : root;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/api/plan') return await handlePlan(req, res, port);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (relative.split(/[\\/]/).some(part => part === '..' || part === '.')) throw new Error('Not found');
    if (!/^(index\.html|src\/|vendor\/three\/)/.test(relative) && !( !production && relative.startsWith('node_modules/three/'))) throw new Error('Not found');
    const mapped = !production && relative.startsWith('vendor/three/') ? relative.replace('vendor/three/addons/', 'node_modules/three/examples/jsm/').replace(/^vendor\/three\//, 'node_modules/three/build/') : relative;
    const file = path.resolve(base, mapped);
    if (!file.startsWith(base + path.sep) || !(await stat(file)).isFile()) throw new Error('Not found');
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('Not found'); }
});
const port = Number(process.env.PORT || 4320);
server.listen(port, '127.0.0.1', () => console.log(`Wander Studio running at http://127.0.0.1:${port}`));
