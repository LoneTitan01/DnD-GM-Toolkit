import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PORT, resolvePort } from '../src/config.js';
import { buildServer } from '../src/server.js';

function logCapture(): { stream: Writable; lines: () => Record<string, unknown>[] } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      chunks.push(chunk.toString('utf8'));
      done();
    },
  });
  return {
    stream,
    lines: () =>
      chunks
        .join('')
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => JSON.parse(line) as Record<string, unknown>),
  };
}

describe('GET /v1/health', () => {
  it('answers ok, uncached, with the start time', async () => {
    const app = buildServer({ logStream: logCapture().stream, uptimeMs: () => 1500 });
    const before = Date.now();
    const response = await app.inject({ method: 'GET', url: '/v1/health' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['content-type']).toMatch(/^application\/json/);
    const body = response.json<{ status: string; startedAt: string; uptimeMs: number }>();
    expect(body.status).toBe('ok');
    expect(body.uptimeMs).toBe(1500);
    expect(Math.abs(Date.parse(body.startedAt) - (before - 1500))).toBeLessThan(1000);
    await app.close();
  });

  it('reports real process uptime by default', async () => {
    const app = buildServer({ logStream: logCapture().stream });
    const body = (await app.inject({ method: 'GET', url: '/v1/health' })).json<{ uptimeMs: number }>();
    expect(body.uptimeMs).toBeGreaterThan(0);
    await app.close();
  });
});

describe('errors', () => {
  it('gives the contract shape for unknown routes, including the old unversioned path', async () => {
    const app = buildServer({ logStream: logCapture().stream });
    for (const url of ['/nothing', '/health', '/v1/nothing']) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode).toBe(404);
      const body = response.json<{ code: string; message: string }>();
      expect(body.code).toBe('not-found');
      expect(body.message.length).toBeGreaterThan(0);
      expect(Object.keys(body).sort()).toEqual(['code', 'message']);
    }
    await app.close();
  });

  it('refuses bodies over 1 MB', async () => {
    const app = buildServer({ logStream: logCapture().stream });
    app.post('/v1/echo', (request) => request.body);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/echo',
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify({ text: 'x'.repeat(1024 * 1024 + 1) }),
    });
    expect(response.statusCode).toBe(413);
    expect(response.json<{ code: string }>().code).toBe('quota');
    await app.close();
  });

  it('answers malformed JSON with the invalid code', async () => {
    const app = buildServer({ logStream: logCapture().stream });
    app.post('/v1/echo', (request) => request.body);
    const response = await app.inject({
      method: 'POST',
      url: '/v1/echo',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(response.statusCode).toBe(400);
    expect(response.json<{ code: string }>().code).toBe('invalid');
    await app.close();
  });
});

describe('logs', () => {
  it('hold only request id, route, status and duration', async () => {
    const capture = logCapture();
    const app = buildServer({ logStream: capture.stream });
    await app.inject({
      method: 'GET',
      url: '/v1/health?email=secret@example.com&token=abc123',
      headers: { authorization: 'Bearer topsecret', cookie: 'sid=cookie-value', 'x-request-id': 'client-chosen' },
      remoteAddress: '203.0.113.9',
    });
    await app.inject({ method: 'GET', url: '/private/path?token=abc123', remoteAddress: '203.0.113.9' });
    await app.close();

    const lines = capture.lines();
    const requests = lines.filter((line) => line.msg === 'request');
    expect(requests).toHaveLength(2);
    for (const line of requests) {
      expect(Object.keys(line).sort()).toEqual(['durationMs', 'level', 'msg', 'reqId', 'route', 'status', 'time']);
      expect(typeof line.reqId).toBe('string');
      expect(typeof line.durationMs).toBe('number');
    }
    expect(requests[0]).toMatchObject({ route: '/v1/health', status: 200 });
    expect(requests[1]).toMatchObject({ route: '(unmatched)', status: 404 });
    expect(requests[0]?.reqId).not.toBe('client-chosen');

    const everything = JSON.stringify(lines);
    for (const leaked of ['203.0.113.9', 'secret@example.com', 'abc123', 'topsecret', 'cookie-value', 'private', 'localhost']) {
      expect(everything).not.toContain(leaked);
    }
  });
});

describe('resolvePort', () => {
  it('defaults to 8080 and accepts valid ports', () => {
    expect(resolvePort(undefined)).toBe(DEFAULT_PORT);
    expect(resolvePort('')).toBe(DEFAULT_PORT);
    expect(resolvePort('10000')).toBe(10000);
    expect(resolvePort('65535')).toBe(65535);
  });

  it('rejects anything else', () => {
    for (const bad of ['0', '65536', '-1', '80.5', 'abc', '8080x', '999999', ' 80']) {
      expect(() => resolvePort(bad)).toThrow(/PORT must be/);
    }
  });
});
