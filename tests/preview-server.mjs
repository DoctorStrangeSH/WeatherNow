import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { resolve, extname, sep } from 'node:path';
import { createGzip } from 'node:zlib';
import { pipeline } from 'node:stream';

const root = resolve(process.cwd());
const port = Number(process.env.PORT || 5500);
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('Bad Request');
    return;
  }

  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = resolve(root, relative);
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  let stat;
  try {
    stat = statSync(file);
    if (!stat.isFile()) throw new Error('Not a file');
  } catch {
    res.writeHead(404).end('Not Found');
    return;
  }

  const type = mime[extname(file).toLowerCase()] || 'application/octet-stream';
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', 'no-store');

  const compressible = /^(text\/|application\/(json|javascript|xml|manifest\+json))/.test(type);
  const acceptedEncodings = (req.headers['accept-encoding'] || '')
    .split(',')
    .map(entry => {
      const [encoding, ...parameters] = entry.trim().toLowerCase().split(';');
      const qualityParameter = parameters.find(parameter => parameter.trim().startsWith('q='));
      const quality = qualityParameter ? Number(qualityParameter.trim().slice(2)) : 1;
      return { encoding, quality: Number.isFinite(quality) ? Math.min(1, Math.max(0, quality)) : 0 };
    });
  const gzipEncoding = acceptedEncodings.find(entry => entry.encoding === 'gzip');
  const wildcardEncoding = acceptedEncodings.find(entry => entry.encoding === '*');
  const acceptsGzip = gzipEncoding ? gzipEncoding.quality > 0 : (wildcardEncoding?.quality || 0) > 0;
  if (compressible && acceptsGzip) {
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    if (req.method === 'HEAD') {
      res.writeHead(200).end();
      return;
    }
    pipeline(createReadStream(file), createGzip({ level: 6 }), res, error => {
      if (error && !res.headersSent) res.writeHead(500).end('Server Error');
    });
    return;
  }

  res.setHeader('Content-Length', stat.size);
  res.writeHead(200);
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => {
  process.stdout.write(`WeatherNow preview server listening on http://127.0.0.1:${port} (gzip enabled)\\n`);
});
