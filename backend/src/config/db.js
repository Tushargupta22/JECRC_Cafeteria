import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import fs from 'fs';
import path from 'path';

let memoryServerInstance = null;
let connectionPromise = null;

/**
 * Redacts credentials from a MongoDB connection URI before logging.
 */
const sanitizeMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string') return '';
  return uri.replace(/(mongodb(?:\+srv)?:\/\/)([^:@/]+):([^@/]+)@/i, '$1***:***@');
};

/**
 * Classifies a MongoDB connection error into a safe, non-sensitive diagnostic category.
 */
const classifyMongoError = (err) => {
  const msg = (err?.message || '').toLowerCase();
  const code = err?.code;
  if (code === 8000 || msg.includes('bad auth') || msg.includes('authentication failed')) {
    return 'AUTH_FAILED';
  }
  if (msg.includes('querysrv') || msg.includes('enotfound') || msg.includes('invalid scheme') || msg.includes('invalid connection string')) {
    return 'INVALID_URI_OR_DNS';
  }
  if (msg.includes('timed out') || msg.includes('server selection') || msg.includes('econnrefused')) {
    return 'NETWORK_OR_TIMEOUT';
  }
  return 'CONNECTION_ERROR';
};

export const isServerlessOrProduction = () => {
  return Boolean(
    process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NODE_ENV === 'production'
  );
};

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Share any in-flight connection attempt across concurrent requests
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = (async () => {
    const uriFromEnv = process.env.MONGODB_URI?.trim();
    const isProdOrServerless = isServerlessOrProduction();

    if (uriFromEnv && uriFromEnv !== 'memory') {
      try {
        console.log(`[DB] Attempting connection to MongoDB at: ${sanitizeMongoUri(uriFromEnv)}`);
        await mongoose.connect(uriFromEnv, {
          serverSelectionTimeoutMS: 8000,
          connectTimeoutMS: 8000
        });
        console.log(`[DB] Connected to MongoDB database: ${mongoose.connection.name}`);
        return mongoose.connection;
      } catch (err) {
        const reason = classifyMongoError(err);
        console.error(`[DB] External MongoDB connection failed (${reason}): ${err.message}`);

        // In serverless/production environments, never fall back to local filesystem MongoMemoryServer
        if (isProdOrServerless) {
          const dbError = new Error(
            reason === 'AUTH_FAILED'
              ? 'MongoDB authentication failed. Please verify MONGODB_URI credentials.'
              : 'Unable to connect to the production MongoDB database.'
          );
          dbError.code = 'DB_CONNECTION_ERROR';
          dbError.reason = reason;
          dbError.statusCode = 503;
          throw dbError;
        }

        console.warn('[DB] Falling back to Persistent Local MongoDB Server for local development.');
      }
    } else if (isProdOrServerless) {
      console.error('[DB] MONGODB_URI is not configured in the production/serverless environment.');
      const dbError = new Error('Database connection string (MONGODB_URI) is not configured.');
      dbError.code = 'DB_CONNECTION_ERROR';
      dbError.reason = 'MISSING_URI';
      dbError.statusCode = 503;
      throw dbError;
    }

    // Local development fallback (Persistent MongoMemoryServer)
    const candidatePaths = [
      process.env.DB_PATH,
      './backend/.data/db',
      './.data/db'
    ].filter(Boolean);

    let dbDir = null;
    for (const p of candidatePaths) {
      const resolved = path.resolve(p);
      if (fs.existsSync(resolved)) {
        dbDir = resolved;
        break;
      }
    }
    if (!dbDir) {
      dbDir = path.resolve(process.env.DB_PATH || './backend/.data/db');
    }
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    // Clean up stale lock file if left over
    const lockFile = path.join(dbDir, 'mongod.lock');
    if (fs.existsSync(lockFile)) {
      try {
        fs.unlinkSync(lockFile);
      } catch (_) {}
    }

    console.log(`[DB] Initializing Persistent MongoDB Server at ${dbDir}...`);
    memoryServerInstance = await MongoMemoryServer.create({
      instance: {
        dbPath: dbDir,
        storageEngine: 'wiredTiger'
      },
      spawn: {
        timeout: 60000
      }
    });
    const memoryUri = memoryServerInstance.getUri();
    await mongoose.connect(memoryUri);
    console.log(`[DB] Persistent MongoDB connected successfully at: ${sanitizeMongoUri(memoryUri)}`);
    return mongoose.connection;
  })();

  try {
    return await connectionPromise;
  } catch (error) {
    console.error('[DB] Database Connection Error:', error.message);
    throw error;
  } finally {
    connectionPromise = null;
  }
};

export const disconnectDB = async () => {
  try {
    connectionPromise = null;
    await mongoose.disconnect();
    if (memoryServerInstance) {
      await memoryServerInstance.stop();
      memoryServerInstance = null;
    }
    console.log('[DB] Disconnected from MongoDB cleanly');
  } catch (err) {
    console.error('[DB] Error during disconnect:', err.message);
  }
};
