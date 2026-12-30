/**
 * Starts the match server. On Render, PORT is set by the host. For the lab
 * fallback, `npm run lab` builds the game and passes `--serve ../client/dist`,
 * so this one process serves the game and the rooms on the school network
 * (works the same on Windows, macOS, and Linux).
 */
import { networkInterfaces } from 'node:os';
import { startMatchServer } from './server';

const port = Number(process.env.PORT ?? 8787);
const serveAt = process.argv.indexOf('--serve');
const staticDir = serveAt >= 0 ? process.argv[serveAt + 1] : undefined;

const server = await startMatchServer({ port, ...(staticDir ? { staticDir } : {}) });
console.log(
  `VIRAL match server on port ${server.port}${staticDir ? `, serving the game from ${staticDir}` : ''}`,
);
if (staticDir) {
  const addresses = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal)
    .map((a) => `http://${a?.address}:${server.port}/`);
  console.log(
    `Players on this network open: ${addresses.join('  ') || `http://localhost:${server.port}/`}`,
  );
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void server.close().then(() => process.exit(0));
  });
}
