import dotenv from 'dotenv';
dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'krikbuzz-live-dev-secret-change-me-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  groqApiKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
  simulatorEnabled: process.env.SIMULATOR_ENABLED !== 'false',
  simulatorIntervalMs: Math.max(800, Number(process.env.SIMULATOR_INTERVAL_MS || 2500)),
  redisUrl: (process.env.REDIS_URL || '').trim(),
  storeFile: process.env.STORE_FILE || '',
};
