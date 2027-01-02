// Serves a web export of the app. node tests/web/servir.mjs <folder> [port]
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join, normalize } from 'node:path';

const [dir, port = 8081] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.ttf': 'font/ttf', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  let f = join(dir, normalize(decodeURIComponent(req.url.split('?')[0])));
  if (!existsSync(f) || statSync(f).isDirectory()) f = join(dir, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
  createReadStream(f).pipe(res);
}).listen(Number(port), () => console.log(`http://localhost:${port}`));
