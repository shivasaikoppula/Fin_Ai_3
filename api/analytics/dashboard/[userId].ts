import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, handleError } from '../../_utils';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId is required' });
    }

    const transactions = await storage.getTransactionsByUser(userId);
    const budgets = await storage.getBudgetsByUser(userId);
    const goals = await storage.getGoalsByUser(userId);
    const health = await storage.getFinancialHealth(userId);

    // Calculate summary metrics
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const thisMonthTransactions = transactions.filter(
      t => new Date(t.date) >= thisMonthStart
    );

    const totalSpend = thisMonthTransactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);

    const totalIncome = thisMonthTransactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);

    const savings = totalIncome - totalSpend;
    const fraudAlerts = transactions.filter(t => t.isFraudulent).length;

    res.json({
      totalSpend,
      totalIncome,
      savings,
      fraudAlerts,
      activeGoals: goals.filter(g => g.status === 'active').length,
      budgetCount: budgets.length,
      healthScore: health?.score || 0,
      transactionCount: thisMonthTransactions.length,
    });
  } catch (error: any) {
    handleError(res, error);
  }
}

