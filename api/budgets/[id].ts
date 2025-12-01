import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeBudget, handleError } from '../_utils';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  const { id } = req.query;

  if (req.method === 'PATCH') {
    try {
      const budget = await storage.updateBudget(id as string, req.body);

      if (!budget) {
        return res.status(404).json({ error: 'Budget not found' });
      }

      res.json(serializeBudget(budget));
    } catch (error: any) {
      handleError(res, error, 400);
    }
  } else if (req.method === 'DELETE') {
    try {
      const deleted = await storage.deleteBudget(id as string);

      if (!deleted) {
        return res.status(404).json({ error: 'Budget not found' });
      }

      res.status(204).send();
    } catch (error: any) {
      handleError(res, error);
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

