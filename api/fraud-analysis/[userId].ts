import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, handleError } from '../_utils';
import { analyzeFraudWithLLM } from '../../server/llm-fraud-analysis';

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
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;

    const analysis = await analyzeFraudWithLLM(transactions, apiKey);

    res.json(analysis);
  } catch (error: any) {
    console.error('Fraud analysis error:', error);
    handleError(res, error);
  }
}

