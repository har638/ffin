import * as aiService from '../services/aiService.js';

/** FR-15: monthly AI insights (?month=YYYY-MM&refresh=1). */
export async function insights(req, res, next) {
  try {
    const result = await aiService.generateInsights(req.user.userId, req.query.month, {
      refresh: req.query.refresh === '1' || req.query.refresh === 'true',
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/** FR-16: chatbot over the user's own data. */
export async function chat(req, res, next) {
  try {
    const result = await aiService.answerQuestion(req.user.userId, req.body?.question);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
