import * as transactionService from '../services/transactionService.js';

export async function add(req, res, next) {
  try {
    const { transaction } = await transactionService.addTransaction(
      req.user.userId,
      req.body || {}
    );
    res.status(201).json({ transaction });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const { transactions } = await transactionService.listTransactions(req.user.userId, {
      month: req.query.month,
      type: req.query.type,
      clientId: req.query.clientId,
      projectId: req.query.projectId,
      limit: req.query.limit,
    });
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await transactionService.deleteTransaction(req.user.userId, req.params.id);
    res.json({ ...result, message: 'Transaction deleted.' });
  } catch (err) {
    next(err);
  }
}
