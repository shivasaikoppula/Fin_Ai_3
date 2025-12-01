import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeTransaction, handleError } from '../_utils';
import { insertTransactionSchema } from '@shared/schema';
import { detectFraud, categorizeTransaction } from '../../server/fraud-detection';
import { calculateFinancialHealth } from '../../server/financial-health';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const data = insertTransactionSchema.parse(req.body);

    // Ensure user exists in database (create if not exists)
    let existingUser = await storage.getUser(data.userId);
    if (!existingUser) {
      await storage.createUser({
        username: data.userId,
        password: '',
        email: `${data.userId}@demo.local`,
      }, data.userId);
    }

    // Auto-categorize if no category provided
    if (!data.category || data.category === 'Other') {
      data.category = categorizeTransaction(
        data.merchant,
        parseFloat(data.amount as string)
      );
    }

    // Ensure date is a Date object and handle optional fields
    const transactionData = {
      ...data,
      date: typeof data.date === 'string' ? new Date(data.date) : data.date,
      description: data.description ?? null,
      location: data.location ?? null,
      accountId: data.accountId ?? null,
      isFraudulent: data.isFraudulent ?? false,
      fraudReason: data.fraudReason ?? null,
    };

    // Check for fraud
    const recentTransactions = await storage.getTransactionsByUser(data.userId);
    const fraudCheck = await detectFraud(transactionData, recentTransactions);

    if (fraudCheck.isFraudulent) {
      transactionData.isFraudulent = true;
      transactionData.fraudReason = fraudCheck.reason || null;
    }

    const transaction = await storage.createTransaction(transactionData);

    // Recalculate financial health after new transaction
    const finalUser = await storage.getUser(data.userId);
    if (finalUser) {
      const allTransactions = await storage.getTransactionsByUser(data.userId);
      const healthMetrics = calculateFinancialHealth(
        allTransactions,
        parseFloat(finalUser.monthlyIncome as string || '0')
      );
      await storage.createOrUpdateFinancialHealth({
        userId: data.userId,
        ...healthMetrics,
      });
    }

    res.status(201).json({ transaction: serializeTransaction(transaction), fraudCheck });
  } catch (error: any) {
    handleError(res, error, 400);
  }
}

