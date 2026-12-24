import * as analyticsService from '../services/analyticsService.js';

/** FR-14: dashboard analytics for ?month=YYYY-MM. */
export async function dashboard(req, res, next) {
  try {
    const data = await analyticsService.getDashboard(req.user.userId, req.query.month);
    res.json(data);
  } catch (err) {
    next(err);
  }
}
