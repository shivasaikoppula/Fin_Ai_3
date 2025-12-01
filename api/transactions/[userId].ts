import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeTransactions, handleError } from '../_utils';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { userId } = req.query;
    const { startDate, endDate } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'userId is required' });
    }

    let transactions;
    if (startDate && endDate) {
      transactions = await storage.getTransactionsByDateRange(
        userId,
        new Date(startDate as string),
        new Date(endDate as string)
      );
    } else {
      transactions = await storage.getTransactionsByUser(userId);
    }

    res.json(serializeTransactions(transactions));
  } catch (error: any) {
    handleError(res, error);
  }
}

