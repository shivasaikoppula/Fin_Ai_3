import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeGoal, handleError } from '../_utils';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  const { id } = req.query;

  if (req.method === 'PATCH') {
    try {
      const goal = await storage.updateGoal(id as string, req.body);

      if (!goal) {
        return res.status(404).json({ error: 'Goal not found' });
      }

      res.json(serializeGoal(goal));
    } catch (error: any) {
      handleError(res, error, 400);
    }
  } else if (req.method === 'DELETE') {
    try {
      const deleted = await storage.deleteGoal(id as string);

      if (!deleted) {
        return res.status(404).json({ error: 'Goal not found' });
      }

      res.status(204).send();
    } catch (error: any) {
      handleError(res, error);
    }
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

