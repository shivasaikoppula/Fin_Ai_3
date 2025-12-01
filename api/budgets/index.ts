import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeBudget, handleError } from '../_utils';
import { insertBudgetSchema } from '@shared/schema';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const data = insertBudgetSchema.parse(req.body);
    const budget = await storage.createBudget(data);
    res.status(201).json(serializeBudget(budget));
  } catch (error: any) {
    handleError(res, error, 400);
  }
}

