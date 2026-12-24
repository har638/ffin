import { AiInsight, Client, Project, Invoice, Transaction, User } from '../models/index.js';
import { getProvider } from '../helpers/ai/index.js';
import * as analyticsService from './analyticsService.js';
import { badRequest, badGateway } from '../helpers/errors.js';
import { monthBounds, currentMonthStr, monthLabel } from '../helpers/format.js';
import logger from '../helpers/logger.js';

/** FR-15: monthly AI insights over the user's own data only (NFR-S7). */
export async function generateInsights(userId, monthParam, { refresh = false } = {}) {
  const month =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonthStr();

  if (!refresh) {
    const stored = await AiInsight.findOne({ userId, month });
    if (stored) {
      return {
        month,
        monthLabel: monthLabel(month),
        summary: stored.summary,
        provider: stored.provider,
        cached: true,
      };
    }
  }

  const data = await analyticsService.getMonthlySummary(userId, month);
  const user = await User.findById(userId);
  const currency = user?.currency || 'USD';
  const provider = getProvider();

  let summary;
  try {
    summary = await provider.generate({ task: 'insights', data, currency });
  } catch (err) {
    logger.error('AI insights failed:', err.message);
    throw badGateway(
      'The AI service is unavailable right now. Please try again in a moment.'
    );
  }

  const existing = await AiInsight.findOne({ userId, month });
  if (existing) {
    await AiInsight.updateOne(
      { _id: existing._id },
      { $set: { summary, provider: provider.name } }
    );
  } else {
    await AiInsight.create({ userId, month, summary, provider: provider.name });
  }

  return {
    month,
    monthLabel: monthLabel(month),
    summary,
    provider: provider.name,
    providerLabel: provider.label,
    cached: false,
  };
}

/**
 * Builds the smallest slice of data that can plausibly answer the question
 * (NFR-S7): when the question names a client, only that client's figures are
 * sent; otherwise the monthly aggregates plus a few recent records.
 */
async function buildChatContext(userId, question) {
  const month = currentMonthStr();
  const summary = await analyticsService.getMonthlySummary(userId, month);
  const q = String(question || '').toLowerCase();

  const clients = await Client.find({ userId });
  const named = clients.find((c) => {
    const name = String(c.name || '').toLowerCase();
    return name && (q.includes(name) || name.split(/\s+/).some((w) => w.length > 3 && q.includes(w)));
  });

  // Flatten the monthly summary into the context so every provider reads the
  // same shape: { today, incomeCents, byClient, ..., recentTransactions? }
  const context = { today: new Date().toISOString().slice(0, 10), ...summary };

  if (named) {
    // Focused slice: only the named client's figures leave the system
    const projects = await Project.find({ userId, clientId: String(named._id) });
    const income = await Transaction.find({
      userId,
      type: 'Income',
      clientId: String(named._id),
    });
    const invoices = await Invoice.find({ userId, clientId: String(named._id) });
    context.focusClient = {
      name: named.name,
      platform: named.platform,
      totalIncomeCents: income.reduce((s, t) => s + (t.amount || 0), 0),
      projectCount: projects.length,
      projects: projects.map((p) => ({
        title: p.title,
        status: p.status,
        amountCents: p.amount,
      })),
      invoices: invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        amountCents: i.amount,
        paymentStatus: i.paymentStatus,
      })),
      unpaidTotalCents: invoices
        .filter((i) => i.paymentStatus === 'Unpaid')
        .reduce((s, i) => s + (i.amount || 0), 0),
    };
    return context;
  }

  // Generic slice: recent transactions only (kept small)
  const recent = await Transaction.find({ userId }).sort({ date: -1, createdAt: -1 }).limit(10);
  context.recentTransactions = recent.map((t) => ({
    type: t.type,
    amountCents: t.amount,
    date: t.date,
    category: t.category,
    description: t.description,
  }));
  return context;
}

/** FR-16: answer a question using only the logged-in user's own records. */
export async function answerQuestion(userId, question) {
  const q = String(question || '').trim();
  if (q.length < 2) throw badRequest('Please type a question.');
  if (q.length > 500) throw badRequest('Please keep questions under 500 characters.');

  const user = await User.findById(userId);
  const currency = user?.currency || 'USD';
  const data = await buildChatContext(userId, q);
  const provider = getProvider();

  try {
    const answer = await provider.generate({ task: 'chat', data, question: q, currency });
    return { answer, provider: provider.name, providerLabel: provider.label };
  } catch (err) {
    logger.error('AI chat failed:', err.message);
    throw badGateway('The AI service is unavailable right now. Please try again in a moment.');
  }
}
