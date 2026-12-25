import * as projectService from '../services/projectService.js';

// --- Clients (FR-8) ---

export async function listClients(req, res, next) {
  try {
    const { clients } = await projectService.listClients(req.user.userId, {
      search: req.query.search || '',
    });
    res.json({ clients });
  } catch (err) {
    next(err);
  }
}

export async function getClient(req, res, next) {
  try {
    const result = await projectService.getClient(req.user.userId, req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function createClient(req, res, next) {
  try {
    const { client } = await projectService.createClient(req.user.userId, req.body || {});
    res.status(201).json({ client });
  } catch (err) {
    next(err);
  }
}

export async function updateClient(req, res, next) {
  try {
    const { client } = await projectService.updateClient(
      req.user.userId,
      req.params.id,
      req.body || {}
    );
    res.json({ client });
  } catch (err) {
    next(err);
  }
}

export async function deleteClient(req, res, next) {
  try {
    const result = await projectService.deleteClient(req.user.userId, req.params.id);
    res.json({ ...result, message: 'Client deleted.' });
  } catch (err) {
    next(err);
  }
}

// --- Projects (FR-8, FR-9) ---

export async function createProject(req, res, next) {
  try {
    const { project } = await projectService.createProject(req.user.userId, req.body || {});
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(req, res, next) {
  try {
    const { project } = await projectService.updateProject(
      req.user.userId,
      req.params.id,
      req.body || {}
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const { project } = await projectService.updateStatus(
      req.user.userId,
      req.params.id,
      req.body?.status
    );
    res.json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const result = await projectService.deleteProject(req.user.userId, req.params.id);
    res.json({ ...result, message: 'Project deleted.' });
  } catch (err) {
    next(err);
  }
}
