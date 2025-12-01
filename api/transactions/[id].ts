import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeTransaction, handleError } from '../_utils';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  const { id } = req.query;

  if (req.method === 'PATCH') {
    try {
      const updates = req.body;
      const transaction = await storage.updateTransaction(id as string, updates);
      
      if (!transaction) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.json(serializeTransaction(transaction));
    } catch (error: any) {
      handleError(res, error, 400);
    }
  } else if (req.method === 'DELETE') {
    try {
      const deleted = await storage.deleteTransaction(id as string);

      if (!deleted) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      res.status(204).send();
    } catch (error: any) {
      handleError(res, error);
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

