import { ClientRequest, Client, Project, User } from '../models/index.js';
import { withTransaction } from '../db/withTransaction.js';
import { badRequest, notFound } from '../helpers/errors.js';
import { isEmail } from '../helpers/slug.js';

const PLATFORMS = ['Fiverr', 'Upwork', 'Direct', 'Other'];

/** FR-4: Submit Client Request — public, no login, linked by slug. */
export async function submitRequest(slug, data = {}) {
  const freelancer = await User.findOne({ requestSlug: String(slug || '') });
  if (!freelancer) throw notFound('This request link does not exist.');

  const clientName = String(data.clientName || '').trim();
  const clientEmail = String(data.clientEmail || '').trim().toLowerCase();
  const projectDetails = String(data.projectDetails || '').trim();
  const platform = String(data.platform || 'Direct').trim();
  const budgetCents = Math.round(Number(data.budget));

  if (clientName.length < 1 || clientName.length > 100) {
    throw badRequest('Please enter your name (1–100 characters).');
  }
  if (!isEmail(clientEmail)) {
    throw badRequest('Please enter a valid email address.');
  }
  if (projectDetails.length < 1 || projectDetails.length > 1000) {
    throw badRequest('Please describe the work you need (1–1000 characters).');
  }
  if (!Number.isFinite(budgetCents) || budgetCents < 0) {
    throw badRequest('Please enter a valid budget (0 or more).');
  }
  if (!PLATFORMS.includes(platform)) {
    throw badRequest('Please choose a valid platform.');
  }

  const request = await ClientRequest.create({
    userId: String(freelancer._id),
    clientName,
    clientEmail,
    projectDetails,
    budget: budgetCents,
    platform,
    status: 'Pending',
    processedAt: null,
  });

  return { request };
}

/** FR-5: list requests (Pending by default; Accepted/Rejected for history). */
export async function listRequests(userId, status = 'Pending') {
  const allowed = ['Pending', 'Accepted', 'Rejected', 'All'];
  const st = allowed.includes(status) ? status : 'Pending';
  const filter = { userId };
  if (st !== 'All') filter.status = st;
  const requests = await ClientRequest.find(filter).sort({ createdAt: -1 });
  return { requests };
}

export async function countPending(userId) {
  return ClientRequest.countDocuments({ userId, status: 'Pending' });
}

/** FR-6: Accept — one transaction creates Client + Project and marks Accepted (D5). */
export async function acceptRequest(userId, requestId) {
  const request = await ClientRequest.findOne({ _id: requestId, userId });
  if (!request || request.status !== 'Pending') {
    // FR-17: never reveal records that are not ours
    throw notFound('Request not found.');
  }

  const title = request.projectDetails.split('\n')[0].slice(0, 150);
  let createdClientId = null;
  let createdProjectId = null;

  try {
    return await withTransaction(async (session) => {
      const opts = session ? { session } : {};
      const client = await Client.create(
        {
          userId,
          requestId: String(request._id),
          name: request.clientName,
          email: request.clientEmail,
          platform: request.platform,
        },
        opts
      );
      createdClientId = String(client._id);
      const project = await Project.create(
        {
          userId,
          clientId: String(client._id),
          title,
          amount: request.budget || 0,
          platform: request.platform,
          status: 'Pending',
          deadline: null,
          completedAt: null,
        },
        opts
      );
      createdProjectId = String(project._id);
      await ClientRequest.updateOne(
        { _id: request._id, userId, status: 'Pending' },
        { $set: { status: 'Accepted', processedAt: new Date() } },
        opts
      );
      return { client, project, request };
    });
  } catch (err) {
    // In-memory backend: compensate so a partial accept never persists (NFR-R3)
    if (createdProjectId) {
      await Project.deleteOne({ _id: createdProjectId, userId }).catch(() => {});
    }
    if (createdClientId) {
      await Client.deleteOne({ _id: createdClientId, userId }).catch(() => {});
    }
    throw err;
  }
}

/** FR-7: Reject — status only, no records created. */
export async function rejectRequest(userId, requestId) {
  const request = await ClientRequest.findOne({ _id: requestId, userId, status: 'Pending' });
  if (!request) throw notFound('Request not found.');

  const updated = await ClientRequest.findOneAndUpdate(
    { _id: request._id, userId, status: 'Pending' },
    { $set: { status: 'Rejected', processedAt: new Date() } },
    { new: true }
  );
  return { request: updated };
}
