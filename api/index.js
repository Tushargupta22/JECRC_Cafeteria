import mongoose from 'mongoose';
import app from '../backend/src/app.js';
import { connectDB } from '../backend/src/config/db.js';
import { bootstrapOwner } from '../backend/src/utils/bootstrapOwner.js';
import Food from '../backend/src/models/Food.js';
import { seedDatabase } from '../backend/src/scripts/seed.js';

let isInitialized = false;
let initPromise = null;

const ensureInitialized = async () => {
  if (isInitialized && mongoose.connection.readyState === 1) {
    return;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await bootstrapOwner();
      const foodCount = await Food.countDocuments();
      if (foodCount === 0) {
        await seedDatabase();
      }
      isInitialized = true;
    })().finally(() => {
      initPromise = null;
    });
  }

  await initPromise;
};

export default async function handler(req, res) {
  const urlPath = (req.url || '').split('?')[0];
  const isHealthCheck = urlPath === '/api/health' || urlPath === '/health';

  try {
    await ensureInitialized();
    return app(req, res);
  } catch (error) {
    const isDbError =
      error?.code === 'DB_CONNECTION_ERROR' ||
      error?.name === 'MongoServerError' ||
      error?.name === 'MongoNetworkError' ||
      error?.name === 'MongooseServerSelectionError' ||
      error?.name === 'MongoServerSelectionError';

    console.error(
      `[Vercel API Handler] Initialization failed (${isDbError ? error.reason || 'DB_ERROR' : 'SERVER_ERROR'}):`,
      error.message
    );

    if (isHealthCheck) {
      return res.status(503).json({
        status: 'unhealthy',
        service: 'JECRC Cafeteria Backend API',
        environment: process.env.NODE_ENV || 'production',
        database: 'disconnected',
        databaseError: isDbError ? (error.reason || 'CONNECTION_ERROR') : undefined,
        adminKeyConfigured: Boolean(process.env.ADMIN_ACCESS_KEY),
        timestamp: new Date()
      });
    }

    if (isDbError) {
      return res.status(503).json({
        success: false,
        code: 'DB_CONNECTION_ERROR',
        message: 'Database service is temporarily unavailable. Please try again shortly.'
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Internal Server Error'
    });
  }
}
