import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, request as httpRequest } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { setTimeout as delay } from 'node:timers/promises';

const root = process.cwd();
const expectedIndex = readFileSync(resolve(root, 'index.html'));
let server;
let port;

function request(path, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolveRequest, reject) => {
    const req = httpRequest({ hostname: '127.0.0.1', port, path, method, headers }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolveRequest({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks)
      }));
    });
    req.on('error', reject);
    req.end();
  });
}

before(async () => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  port = probe.address().port;
  await new Promise((resolveClose, rejectClose) => probe.close(error => error ? rejectClose(error) : resolveClose()));

  server = spawn(process.execPath, [resolve(root, 'tests/preview-server.mjs')], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore'
  });

  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (server.exitCode !== null) throw new Error('Preview server exited before becoming ready');
    try {
      const response = await request('/');
      if (response.status === 200) {
        ready = true;
        break;
      }
    } catch {}
    await delay(100);
  }
  assert.equal(ready, true, 'Preview server should become ready');
});

after(() => {
  if (server && server.exitCode === null) server.kill();
});

test('serves HTML with gzip when the client accepts gzip', async () => {
  const response = await request('/', { headers: { 'Accept-Encoding': 'gzip' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-encoding'], 'gzip');
  assert.deepEqual(gunzipSync(response.body), expectedIndex);
});

test('does not gzip when gzip has an explicit quality of zero', async () => {
  const response = await request('/', {
    headers: { 'Accept-Encoding': 'gzip;q=0, *;q=1' }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-encoding'], undefined);
  assert.deepEqual(response.body, expectedIndex);
});

test('supports wildcard gzip negotiation when gzip is not listed', async () => {
  const response = await request('/', { headers: { 'Accept-Encoding': '*;q=0.5' } });
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-encoding'], 'gzip');
  assert.deepEqual(gunzipSync(response.body), expectedIndex);
});

test('supports HEAD without returning a response body', async () => {
  const response = await request('/style.css', {
    method: 'HEAD',
    headers: { 'Accept-Encoding': 'gzip' }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers['content-encoding'], 'gzip');
  assert.equal(response.body.length, 0);
});

test('returns 404 for missing files', async () => {
  const response = await request('/this-file-does-not-exist.txt');
  assert.equal(response.status, 404);
});

test('blocks paths that escape the preview root', async () => {
  const response = await request('/..%2F..%2Fetc%2Fpasswd');
  assert.equal(response.status, 403);
});
