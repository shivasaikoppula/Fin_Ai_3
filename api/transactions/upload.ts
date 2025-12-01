import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeTransactions, handleError } from '../_utils';
import { parseMultipartFormData } from '../_upload-utils';
import { parse } from 'csv-parse/sync';
import { categorizeTransaction } from '../../server/fraud-detection';
import { detectFraud } from '../../server/fraud-detection';
import { calculateFinancialHealth } from '../../server/financial-health';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const formData = await parseMultipartFormData(req);
    const file = formData.files.file;
    const userId = formData.fields.userId;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const csvContent = file.buffer.toString('utf-8');
    const records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
    }) as Array<Record<string, string>>;

    // Ensure user exists
    let existingUser = await storage.getUser(userId);
    if (!existingUser) {
      await storage.createUser({
        username: userId,
        password: '',
        email: `${userId}@demo.local`,
      }, userId);
    }

    const createdTransactions = [];
    const fraudulentTransactions = [];

    for (const record of records) {
      const category = categorizeTransaction(
        record.merchant || record.description || 'Unknown',
        parseFloat(record.amount || '0')
      );

      const transactionData = {
        userId,
        date: new Date(record.date || new Date().toISOString()),
        amount: record.amount || '0',
        merchant: record.merchant || record.description || 'Unknown',
        category: category,
        type: parseFloat(record.amount || '0') >= 0 ? 'income' : 'expense',
        description: record.description || null,
        location: record.location || null,
        accountId: record.accountId || null,
        isFraudulent: false,
        fraudReason: null,
      };

      const recentTransactions = await storage.getTransactionsByUser(userId);
      const fraudCheck = await detectFraud(transactionData, recentTransactions);

      if (fraudCheck.isFraudulent) {
        transactionData.isFraudulent = true;
        transactionData.fraudReason = (fraudCheck.reason || null) as any;
        fraudulentTransactions.push(transactionData);
      }

      const transaction = await storage.createTransaction(transactionData);
      createdTransactions.push(transaction);
    }

    // Recalculate financial health
    const csvUser = await storage.getUser(userId);
    if (csvUser) {
      const allTransactions = await storage.getTransactionsByUser(userId);
      const healthMetrics = calculateFinancialHealth(
        allTransactions,
        parseFloat(csvUser.monthlyIncome as string || '0')
      );
      await storage.createOrUpdateFinancialHealth({
        userId,
        ...healthMetrics,
      });
    }

    res.status(201).json({
      count: createdTransactions.length,
      created: createdTransactions.length,
      transactions: serializeTransactions(createdTransactions),
      fraudCount: fraudulentTransactions.length,
      fraudulent: serializeTransactions(fraudulentTransactions),
    });
  } catch (error: any) {
    handleError(res, error, 400);
  }
}

