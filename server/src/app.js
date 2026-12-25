import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from './config.js';
import { apiLimiter, authLimiter, publicRequestLimiter } from './middleware/rateLimiter.js';
import { requireAuth } from './middleware/auth.js';
import { requireFields } from './middleware/validate.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import * as authController from './controllers/authController.js';
import * as profileController from './controllers/profileController.js';
import * as requestController from './controllers/requestController.js';
import * as projectController from './controllers/projectController.js';
import * as transactionController from './controllers/transactionController.js';
import * as invoiceController from './controllers/invoiceController.js';
import * as analyticsController from './controllers/analyticsController.js';
import * as aiController from './controllers/aiController.js';
import { backend } from './models/index.js';

/**
 * Express application.
 * Middleware pipeline (SDS 3.1): rateLimiter -> authMiddleware -> validate
 * -> controllers -> errorHandler.
 */
export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(
  cors({
    origin: config.clientUrl ? config.clientUrl.split(',') : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// --- health / info ---
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'freelancefin-api', backend });
});

// --- global rate limiter on everything under /api ---
app.use('/api', apiLimiter);

// --- FR-1 / FR-2: auth ---
app.post('/api/auth/register', authLimiter, requireFields(['name', 'email', 'password']), authController.register);
app.post('/api/auth/login', authLimiter, requireFields(['email', 'password']), authController.login);

// --- FR-3: profile & payment details ---
app.get('/api/profile', requireAuth, profileController.getProfile);
app.put('/api/profile', requireAuth, profileController.updateProfile);
app.put('/api/profile/payment', requireAuth, profileController.updatePayment);

// --- FR-4..FR-7: client requests (public submit, protected review) ---
app.post('/api/requests/:slug', publicRequestLimiter, requestController.submit);
app.get('/api/requests', requireAuth, requestController.listPending);
app.put('/api/requests/:id/accept', requireAuth, requestController.accept);
app.put('/api/requests/:id/reject', requireAuth, requestController.reject);

// --- FR-8 / FR-9: clients & projects ---
app.get('/api/clients', requireAuth, projectController.listClients);
app.post('/api/clients', requireAuth, requireFields(['name']), projectController.createClient);
app.get('/api/clients/:id', requireAuth, projectController.getClient);
app.put('/api/clients/:id', requireAuth, projectController.updateClient);
app.delete('/api/clients/:id', requireAuth, projectController.deleteClient);

app.post('/api/projects', requireAuth, requireFields(['clientId', 'title', 'amount']), projectController.createProject);
app.put('/api/projects/:id', requireAuth, projectController.updateProject);
app.put('/api/projects/:id/status', requireAuth, requireFields(['status']), projectController.updateStatus);
app.delete('/api/projects/:id', requireAuth, projectController.deleteProject);

// --- FR-12 / FR-13: transactions ---
app.post('/api/transactions', requireAuth, requireFields(['type', 'amount', 'date']), transactionController.add);
app.get('/api/transactions', requireAuth, transactionController.list);
app.delete('/api/transactions/:id', requireAuth, transactionController.remove);

// --- FR-10 / FR-11: invoices ---
app.get('/api/invoices', requireAuth, invoiceController.list);
app.post('/api/invoices', requireAuth, requireFields(['projectId']), invoiceController.create);
app.post('/api/invoices/:id/resend', requireAuth, invoiceController.resend);
app.put('/api/invoices/:id/paid', requireAuth, invoiceController.markPaid);
app.get('/api/invoices/:id/pdf', requireAuth, invoiceController.getPdf);

// --- FR-14: analytics ---
app.get('/api/analytics/dashboard', requireAuth, analyticsController.dashboard);

// --- FR-15 / FR-16: AI ---
app.get('/api/ai/insights', requireAuth, aiController.insights);
app.post('/api/ai/chat', requireAuth, requireFields(['question']), aiController.chat);

// --- pipeline end ---
app.use('/api', notFound);

// Optional single-service production deployment: serve the Vite build and SPA routes.
// API routes above always take precedence; unknown /api routes remain JSON 404s.
if (config.serveClient) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(path.join(clientDist, 'index.html'))) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }
}

app.use(errorHandler);

export default app;
