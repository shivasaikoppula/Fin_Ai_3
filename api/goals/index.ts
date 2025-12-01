import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeGoal, handleError } from '../_utils';
import { insertGoalSchema } from '@shared/schema';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const data = insertGoalSchema.parse(req.body);
    const goal = await storage.createGoal(data);
    res.status(201).json(serializeGoal(goal));
  } catch (error: any) {
    handleError(res, error, 400);
  }
}

