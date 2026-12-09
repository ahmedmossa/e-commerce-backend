/**
 * ============================================================================
 * File: server.js
 * Track: Track 01 - Infrastructure & Core Setup
 * Owner: Ahmed Ibrahim Mossa (Team Leader)
 * Description: Application entry point supporting local/traditional Node.js
 *              server startup (with graceful shutdown) and Vercel Serverless
 *              execution with cached MongoDB connection initialization.
 * ============================================================================
 */

import 'dotenv/config';
import connectDB, { disconnectDB } from './config/db.js';
import app from './index.js';

const parsedPort = Number(process.env.PORT);
const PORT =
  Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 5000;
const ENV = process.env.NODE_ENV || 'development';
const IS_VERCEL = Boolean(process.env.VERCEL);
const SHUTDOWN_TIMEOUT_MS = 10000;

let httpServer = null;
let isShuttingDown = false;
let dbConnectionPromise = null;

/**
 * Ensures MongoDB is connected once per process/warm container.
 * @returns {Promise<void>}
 */
const ensureDatabaseConnected = async () => {
  if (!dbConnectionPromise) {
    dbConnectionPromise = connectDB().catch((err) => {
      dbConnectionPromise = null;
      throw err;
    });
  }
  await dbConnectionPromise;
};

/**
 * Gracefully closes the HTTP server before terminating the Node.js process.
 * @param {number} exitCode
 */
const finalizeExit = async (exitCode) => {
  try {
    await disconnectDB();
  } catch (dbErr) {
    console.error('Error while disconnecting from MongoDB:', dbErr);
  }
  process.exit(exitCode);
};

const shutdown = (exitCode, reason, err) => {
  if (IS_VERCEL) {
    if (err !== undefined) {
      console.error(`${reason}:`, err);
    }
    return;
  }

  if (isShuttingDown) return;
  isShuttingDown = true;

  if (err !== undefined) {
    console.error(`${reason}:`, err);
  } else {
    console.log(`${reason}`);
  }

  if (!httpServer) {
    void finalizeExit(exitCode);
    return;
  }

  const forceExitTimer = setTimeout(() => {
    console.error('Forced shutdown after graceful timeout elapsed.');
    void finalizeExit(exitCode);
  }, SHUTDOWN_TIMEOUT_MS);

  forceExitTimer.unref();

  httpServer.close((closeErr) => {
    clearTimeout(forceExitTimer);
    if (closeErr) {
      console.error('Error while closing HTTP server:', closeErr);
    }
    void finalizeExit(exitCode);
  });
};

if (!IS_VERCEL) {
  process.on('uncaughtException', (err) => {
    shutdown(1, 'UNCAUGHT EXCEPTION - Shutting down', err);
  });

  process.on('unhandledRejection', (reason) => {
    shutdown(1, 'UNHANDLED REJECTION - Shutting down', reason);
  });

  process.on('SIGTERM', () => {
    shutdown(0, 'SIGTERM received - Shutting down gracefully');
  });

  process.on('SIGINT', () => {
    shutdown(0, 'SIGINT received - Shutting down gracefully');
  });
}

/**
 * Connects to the database first, then binds the HTTP server to PORT.
 * @returns {Promise<import('http').Server | null>}
 */
const startServer = async () => {
  await ensureDatabaseConnected();

  if (IS_VERCEL) {
    return null;
  }

  const server = app.listen(PORT, () => {
    console.log(`Server running in ${ENV} mode on port ${PORT}`);
  });

  server.on('error', (err) => {
    shutdown(1, `HTTP Server Error: ${err.message}`, err);
  });

  return server;
};

if (!IS_VERCEL) {
  startServer()
    .then((server) => {
      httpServer = server;
    })
    .catch((error) => {
      shutdown(1, 'Failed to start server', error);
    });
} else {
  // Warm up DB connection during cold start on Vercel
  void ensureDatabaseConnected().catch((err) => {
    console.error('Vercel initial DB connection warning:', err?.message || err);
  });
}

export default app;