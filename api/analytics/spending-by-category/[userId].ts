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
    const expenses = transactions.filter(t => t.type === 'expense');

    const categoryTotals = expenses.reduce((acc, t) => {
      const category = t.category;
      acc[category] = (acc[category] || 0) + parseFloat(t.amount as string);
      return acc;
    }, {} as Record<string, number>);

    const result = Object.entries(categoryTotals).map(([category, amount]) => ({
      category,
      amount,
    })).sort((a, b) => b.amount - a.amount);

    res.json(result);
  } catch (error: any) {
    handleError(res, error);
  }
}

