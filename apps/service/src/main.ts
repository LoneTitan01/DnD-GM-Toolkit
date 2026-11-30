import { resolvePort } from './config.js';
import { buildServer } from './server.js';

const SHUTDOWN_LIMIT_MS = 10_000;

async function main(): Promise<void> {
  const port = resolvePort(process.env.PORT);
  const app = buildServer();
  await app.ready();
  // Listening on the raw server (not app.listen) keeps Fastify from logging the bound address.
  await new Promise<void>((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen({ port, host: '0.0.0.0' }, resolve);
  });
  app.log.info({ port }, 'listening');

  let stopping = false;
  const stop = (signal: string): void => {
    if (stopping) {
      return;
    }
    stopping = true;
    app.log.info({ signal }, 'shutting down');
    const limit = setTimeout(() => process.exit(1), SHUTDOWN_LIMIT_MS);
    limit.unref();
    app.close().then(
      () => process.exit(0),
      () => process.exit(1),
    );
  };
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
