import { Transaction, Client, Project } from '../models/index.js';
import { badRequest, notFound } from '../helpers/errors.js';
import { monthBounds } from '../helpers/format.js';

const TYPES = ['Income', 'Expense'];

/**
 * FR-12: Add Transaction.
 * Income MUST be linked to a client and a project (business rule);
 * expense links are optional but validated for ownership when given.
 */
export async function addTransaction(userId, data = {}) {
  const type = String(data.type || '').trim();
  const amount = Math.round(Number(data.amount));
  const date = data.date ? new Date(data.date) : new Date();

  if (!TYPES.includes(type)) throw badRequest('Type must be Income or Expense.');
  if (!Number.isFinite(amount) || amount <= 0) {
    throw badRequest('Amount must be a positive number.');
  }
  if (Number.isNaN(date.getTime())) throw badRequest('Please provide a valid date.');
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    throw badRequest('The date cannot be more than one day in the future.');
  }

  const clientId = data.clientId ? String(data.clientId) : null;
  const projectId = data.projectId ? String(data.projectId) : null;

  if (type === 'Income') {
    if (!clientId || !projectId) {
      throw badRequest('Income must be linked to a client and a project.');
    }
    const client = await Client.findOne({ _id: clientId, userId });
    if (!client) throw badRequest('Selected client not found.');
    const project = await Project.findOne({ _id: projectId, userId, clientId });
    if (!project) throw badRequest('Selected project not found for this client.');
  } else {
    if (clientId) {
      const client = await Client.findOne({ _id: clientId, userId });
      if (!client) throw badRequest('Selected client not found.');
    }
    if (projectId) {
      const project = await Project.findOne({ _id: projectId, userId });
      if (!project) throw badRequest('Selected project not found.');
    }
  }

  const transaction = await Transaction.create({
    userId,
    type,
    amount,
    date,
    clientId,
    projectId,
    category: String(data.category || 'Other').trim().slice(0, 50) || 'Other',
    description: String(data.description || '').trim().slice(0, 300),
  });

  return { transaction };
}

/** FR-13: list transactions with month / type / client filters. */
export async function listTransactions(userId, { month, type, clientId, projectId, limit } = {}) {
  const filter = { userId };

  if (month) {
    const { start, end } = monthBounds(month);
    filter.date = { $gte: start, $lt: end };
  }
  if (type && TYPES.includes(type)) filter.type = type;
  if (clientId) filter.clientId = String(clientId);
  if (projectId) filter.projectId = String(projectId);

  let query = Transaction.find(filter).sort({ date: -1, createdAt: -1 });
  if (limit) query = query.limit(Number(limit));

  const transactions = await query;

  // Resolve display names in one pass
  const clientIds = [...new Set(transactions.map((t) => t.clientId).filter(Boolean).map(String))];
  const projectIds = [...new Set(transactions.map((t) => t.projectId).filter(Boolean).map(String))];
  const [clients, projects] = await Promise.all([
    clientIds.length ? Client.find({ _id: { $in: clientIds }, userId }) : [],
    projectIds.length ? Project.find({ _id: { $in: projectIds }, userId }) : [],
  ]);
  const clientName = new Map(clients.map((c) => [String(c._id), c.name]));
  const projectTitle = new Map(projects.map((p) => [String(p._id), p.title]));

  const items = transactions.map((t) => ({
    ...t,
    clientName: t.clientId ? clientName.get(String(t.clientId)) || null : null,
    projectTitle: t.projectId ? projectTitle.get(String(t.projectId)) || null : null,
  }));

  return { transactions: items };
}

export async function deleteTransaction(userId, transactionId) {
  const t = await Transaction.findOne({ _id: transactionId, userId });
  if (!t) throw notFound('Transaction not found.');
  await Transaction.deleteOne({ _id: transactionId, userId });
  return { deleted: true };
}
