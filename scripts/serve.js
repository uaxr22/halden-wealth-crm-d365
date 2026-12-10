// Minimal static server for local use and Playwright (no dependencies).
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..', process.argv[2] || 'app');
const port = +process.env.PORT || 4173;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': (types[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8' });
    res.end(b);
  });
}).listen(port, () => console.log('Serving ' + root + ' on http://localhost:' + port));
