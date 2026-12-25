import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const root = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 4010),
  mongoUri: process.env.MONGODB_URI || '',
  dataFile: process.env.DATA_FILE
    ? path.resolve(root, process.env.DATA_FILE)
    : path.resolve(root, 'data/db.json'),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5200',
  // Render serves the built React app from the same Express service.
  serveClient: process.env.SERVE_CLIENT === 'true' || process.env.NODE_ENV === 'production',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || '',
  },
  ai: {
    provider: (process.env.AI_PROVIDER || 'auto').toLowerCase(),
    openaiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    geminiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
  },
  seedIfEmpty: process.env.SEED_IF_EMPTY !== '0',
  emailLogDir: path.resolve(root, 'data/outbox'),
};

export default config;
