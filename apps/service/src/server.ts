import { randomUUID } from 'node:crypto';
import type { Writable } from 'node:stream';
import Fastify, { LogController, type FastifyInstance, type FastifyRequest } from 'fastify';

/** Contract: base path /v1, bodies limited to 1 MB (contracts/service-api.md). */
export const BASE_PATH = '/v1';
export const BODY_LIMIT_BYTES = 1024 * 1024;

/**
 * Replaces Fastify's own request log lines, which include the method, URL (with its query string), address and error
 * text. Our onResponse hook writes the one line we allow. Failures after a response has started get a fixed message.
 */
class RedactedLogController extends LogController {
  override incomingRequest(): void {
    // Deliberately silent.
  }
  override requestCompleted(): void {
    // Deliberately silent.
  }
  override routeNotFound(): void {
    // Deliberately silent.
  }
  override defaultErrorLog(): void {
    // Deliberately silent.
  }
  override streamError(_error: unknown, request: FastifyRequest): void {
    request.log.error('response stream failed');
  }
  override writeHeadError(_error: unknown, request: FastifyRequest): void {
    request.log.error('response could not be written');
  }
  override serializerError(_error: unknown, request: FastifyRequest): void {
    request.log.error('response could not be serialized');
  }
}

export interface BuildServerOptions {
  /** Where log lines go. Defaults to standard output. Tests pass their own stream. */
  logStream?: Writable;
  /** Milliseconds since the process started. Tests pass a fixed value. */
  uptimeMs?: () => number;
}

interface ErrorBody {
  code: string;
  message: string;
}

/**
 * Builds the service without listening, so tests can use inject().
 *
 * Logs hold the request id, route, status and duration only (research.md R12). Nothing from the request (address,
 * headers, URL, query string or body) is ever logged; unmatched routes are logged as "(unmatched)".
 */
export function buildServer(options: BuildServerOptions = {}): FastifyInstance {
  const uptimeMs = options.uptimeMs ?? (() => Math.round(process.uptime() * 1000));

  const app = Fastify({
    logger: {
      level: 'info',
      base: null,
      timestamp: true,
      ...(options.logStream ? { stream: options.logStream } : {}),
    },
    logController: new RedactedLogController(),
    bodyLimit: BODY_LIMIT_BYTES,
    // Never trust a client-supplied request id.
    requestIdHeader: false,
    genReqId: () => randomUUID(),
    forceCloseConnections: 'idle',
  });

  app.addHook('onResponse', (request, reply, done) => {
    request.log.info(
      {
        route: request.routeOptions.url ?? '(unmatched)',
        status: reply.statusCode,
        durationMs: Math.round(reply.elapsedTime),
      },
      'request',
    );
    done();
  });

  app.setNotFoundHandler((_request, reply) => {
    const body: ErrorBody = { code: 'not-found', message: 'That address does not exist. Check the link and try again.' };
    return reply.code(404).header('cache-control', 'no-store').send(body);
  });

  // Errors are answered in the contract's shape. The error itself is not logged: its text can echo request data.
  app.setErrorHandler((error: { statusCode?: number }, _request, reply) => {
    const status = error.statusCode;
    if (status !== undefined && status >= 400 && status < 500) {
      const tooLarge = status === 413;
      const body: ErrorBody = {
        code: tooLarge ? 'quota' : 'invalid',
        message: tooLarge
          ? 'That request is too large. Send less data and try again.'
          : 'That request could not be read. Check it and try again.',
      };
      return reply.code(status).header('cache-control', 'no-store').send(body);
    }
    const body: ErrorBody = { code: 'unavailable', message: 'The service had a problem. Wait a moment and try again.' };
    return reply.code(503).header('cache-control', 'no-store').send(body);
  });

  // No database use. Also the wake-up call, so it must answer quickly. startedAt and uptimeMs let tools/check-deployed
  // tell a process that really restarted from one that was already running.
  app.get(`${BASE_PATH}/health`, (_request, reply) => {
    const uptime = uptimeMs();
    return reply
      .header('cache-control', 'no-store')
      .send({ status: 'ok', startedAt: new Date(Date.now() - uptime).toISOString(), uptimeMs: uptime });
  });

  return app;
}
