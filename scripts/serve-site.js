// Serves site/ under /viral/, the path GitHub Pages uses, to check the
// production build locally before deploying (T-014). Usage: npm run preview:site
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = 'site';
const prefix = '/viral';
const port = Number(process.env.PORT ?? 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/' || url.pathname === prefix) {
    res.writeHead(302, { location: `${prefix}/` }).end();
    return;
  }
  if (!url.pathname.startsWith(`${prefix}/`)) {
    res.writeHead(404).end('Not found');
    return;
  }
  let file = join(root, normalize(decodeURIComponent(url.pathname.slice(prefix.length))));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, () =>
  console.log(`http://localhost:${port}${prefix}/  (editor: ${prefix}/editor/)`),
);
