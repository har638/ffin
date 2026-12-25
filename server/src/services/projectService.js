import { Client, Project, Transaction, Invoice } from '../models/index.js';
import { badRequest, notFound } from '../helpers/errors.js';

const PLATFORMS = ['Fiverr', 'Upwork', 'Direct', 'Other'];
const STATUSES = ['Pending', 'In Progress', 'Completed'];

async function groupProjectsByClient(userId) {
  const projects = await Project.find({ userId }).sort({ createdAt: -1 });
  const byClient = new Map();
  for (const p of projects) {
    const key = String(p.clientId);
    if (!byClient.has(key)) byClient.set(key, []);
    byClient.get(key).push(p);
  }
  return byClient;
}

/** FR-8: clients with their projects (name, amount, status). */
export async function listClients(userId, { search = '' } = {}) {
  const filter = { userId };
  if (search) filter.name = { $regex: new RegExp(escapeRegex(String(search).trim()), 'i') };

  const clients = await Client.find(filter).sort({ name: 1 });
  const byClient = await groupProjectsByClient(userId);

  const income = await Transaction.find({ userId, type: 'Income' });
  const earned = new Map();
  for (const t of income) {
    const key = String(t.clientId || '');
    earned.set(key, (earned.get(key) || 0) + (t.amount || 0));
  }

  const list = clients.map((c) => {
    const projects = byClient.get(String(c._id)) || [];
    return {
      ...c,
      projects,
      projectCount: projects.length,
      totalEarnedCents: earned.get(String(c._id)) || 0,
    };
  });

  return { clients: list };
}

/** Client detail: projects + total earnings + pending (unpaid invoices). */
export async function getClient(userId, clientId) {
  const client = await Client.findOne({ _id: clientId, userId });
  if (!client) throw notFound('Client not found.');

  const projects = await Project.find({ userId, clientId }).sort({ createdAt: -1 });
  const income = await Transaction.find({ userId, type: 'Income', clientId });
  const totalEarnedCents = income.reduce((sum, t) => sum + (t.amount || 0), 0);

  const projectIds = projects.map((p) => String(p._id));
  const invoices = projectIds.length
    ? await Invoice.find({ userId, projectId: { $in: projectIds } })
    : [];
  const pendingCents = invoices
    .filter((i) => i.paymentStatus === 'Unpaid')
    .reduce((sum, i) => sum + (i.amount || 0), 0);

  const transactions = await Transaction.find({ userId, clientId })
    .sort({ date: -1, createdAt: -1 })
    .limit(50);

  return { client, projects, totalEarnedCents, pendingCents, transactions, invoices };
}

/** Add a client manually (summary: Client Management module). */
export async function createClient(userId, data = {}) {
  const name = String(data.name || '').trim();
  const email = String(data.email || '').trim().toLowerCase();
  const platform = String(data.platform || 'Direct').trim();

  if (name.length < 1 || name.length > 100) {
    throw badRequest('Please enter a client name (1–100 characters).');
  }
  if (!PLATFORMS.includes(platform)) throw badRequest('Please choose a valid platform.');

  const client = await Client.create({
    userId,
    requestId: null,
    name,
    email: email || '',
    platform,
  });
  return { client };
}

export async function updateClient(userId, clientId, data = {}) {
  const client = await Client.findOne({ _id: clientId, userId });
  if (!client) throw notFound('Client not found.');

  const update = {};
  if (data.name !== undefined) {
    const name = String(data.name).trim();
    if (name.length < 1 || name.length > 100) {
      throw badRequest('Please enter a client name (1–100 characters).');
    }
    update.name = name;
  }
  if (data.email !== undefined) update.email = String(data.email).trim().toLowerCase();
  if (data.platform !== undefined) {
    if (!PLATFORMS.includes(data.platform)) throw badRequest('Please choose a valid platform.');
    update.platform = data.platform;
  }

  const updated = await Client.findOneAndUpdate(
    { _id: clientId, userId },
    { $set: update },
    { new: true }
  );
  return { client: updated };
}

/** Delete only when nothing depends on the client (keeps records consistent). */
export async function deleteClient(userId, clientId) {
  const client = await Client.findOne({ _id: clientId, userId });
  if (!client) throw notFound('Client not found.');

  const projects = await Project.find({ userId, clientId });
  if (projects.length) {
    throw badRequest('This client still has projects. Remove the projects first.');
  }
  const txns = await Transaction.find({ userId, clientId });
  if (txns.length) {
    throw badRequest('This client still has transactions. Remove them first.');
  }

  await Client.deleteOne({ _id: clientId, userId });
  return { deleted: true };
}

/** Add a project manually. */
export async function createProject(userId, data = {}) {
  const clientId = String(data.clientId || '');
  const title = String(data.title || '').trim();
  const amount = Math.round(Number(data.amount));
  const platform = String(data.platform || 'Direct').trim();
  const status = STATUSES.includes(data.status) ? data.status : 'Pending';

  const client = await Client.findOne({ _id: clientId, userId });
  if (!client) throw badRequest('Please choose a valid client.');
  if (title.length < 1 || title.length > 150) {
    throw badRequest('Please enter a project title (1–150 characters).');
  }
  if (!Number.isFinite(amount) || amount < 0) {
    throw badRequest('Please enter a valid amount (0 or more).');
  }
  if (!PLATFORMS.includes(platform)) throw badRequest('Please choose a valid platform.');

  const project = await Project.create({
    userId,
    clientId,
    title,
    amount,
    platform,
    status,
    deadline: data.deadline ? new Date(data.deadline) : null,
    completedAt: status === 'Completed' ? new Date() : null,
  });
  return { project };
}

export async function updateProject(userId, projectId, data = {}) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw notFound('Project not found.');

  const update = {};
  if (data.title !== undefined) {
    const title = String(data.title).trim();
    if (title.length < 1 || title.length > 150) {
      throw badRequest('Please enter a project title (1–150 characters).');
    }
    update.title = title;
  }
  if (data.amount !== undefined) {
    const amount = Math.round(Number(data.amount));
    if (!Number.isFinite(amount) || amount < 0) throw badRequest('Please enter a valid amount.');
    update.amount = amount;
  }
  if (data.deadline !== undefined) {
    update.deadline = data.deadline ? new Date(data.deadline) : null;
  }

  const updated = await Project.findOneAndUpdate(
    { _id: projectId, userId },
    { $set: update },
    { new: true }
  );
  return { project: updated };
}

/** FR-9: update status (Pending / In Progress / Completed) with validation. */
export async function updateStatus(userId, projectId, status) {
  if (!STATUSES.includes(status)) {
    throw badRequest('Invalid status. Allowed: Pending, In Progress, Completed.');
  }
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw notFound('Project not found.');

  const update = { status };
  update.completedAt = status === 'Completed' ? new Date() : null;

  const updated = await Project.findOneAndUpdate(
    { _id: projectId, userId },
    { $set: update },
    { new: true }
  );
  return { project: updated };
}

/** Delete only when the project has no invoices (audit trail). */
export async function deleteProject(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) throw notFound('Project not found.');

  const invoices = await Invoice.find({ userId, projectId });
  if (invoices.length) {
    throw badRequest('This project has an invoice and cannot be deleted.');
  }
  const txns = await Transaction.find({ userId, projectId });
  if (txns.length) {
    throw badRequest('This project has transactions. Remove them first.');
  }

  await Project.deleteOne({ _id: projectId, userId });
  return { deleted: true };
}

export { STATUSES, PLATFORMS };

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
