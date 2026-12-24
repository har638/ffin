import * as requestService from '../services/requestService.js';

export async function submit(req, res, next) {
  try {
    const { request } = await requestService.submitRequest(req.params.slug, req.body || {});
    res.status(201).json({
      message: 'Your request has been sent. The freelancer will get back to you soon.',
      request: {
        id: String(request._id),
        status: request.status,
        createdAt: request.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listPending(req, res, next) {
  try {
    const status = req.query.status || 'Pending';
    const { requests } = await requestService.listRequests(req.user.userId, status);
    const pendingCount = await requestService.countPending(req.user.userId);
    res.json({ requests, pendingCount });
  } catch (err) {
    next(err);
  }
}

export async function accept(req, res, next) {
  try {
    const result = await requestService.acceptRequest(req.user.userId, req.params.id);
    res.json({
      message: 'Request accepted — client and project created.',
      client: result.client,
      project: result.project,
    });
  } catch (err) {
    next(err);
  }
}

export async function reject(req, res, next) {
  try {
    const result = await requestService.rejectRequest(req.user.userId, req.params.id);
    res.json({ message: 'Request rejected.', request: result.request });
  } catch (err) {
    next(err);
  }
}
