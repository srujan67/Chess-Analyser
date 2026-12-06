import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load environment variables from backend/.env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

import app from './app.js';
import pool from './config/db.js';
import { closeStockfishService } from './services/stockfishService.js';

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`Chess Analyser backend listening on port ${PORT}`);
  console.log(`API health check: http://localhost:${PORT}/api/health`);
  console.log(`Database health check: http://localhost:${PORT}/api/health/db`);
});

let isShuttingDown = false;
async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}; shutting down Chess Analyser backend.`);

  server.close(async (error) => {
    if (error) {
      console.error('[Shutdown Error] Failed to close HTTP server:', error);
    }

    const results = await Promise.allSettled([
      closeStockfishService(),
      pool.end(),
    ]);

    if (results[0].status === 'rejected') {
      console.error('[Shutdown Error] Failed to stop Stockfish:', results[0].reason);
    }
    if (results[1].status === 'rejected') {
      console.error('[Shutdown Error] Failed to close MySQL pool:', results[1].reason);
    }
    process.exitCode = error || results.some((result) => result.status === 'rejected') ? 1 : 0;
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

export default server;
