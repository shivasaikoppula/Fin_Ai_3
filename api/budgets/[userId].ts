import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeBudgets, handleError } from '../_utils';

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

    const budgets = await storage.getBudgetsByUser(userId);
    res.json(serializeBudgets(budgets));
  } catch (error: any) {
    handleError(res, error);
  }
}

