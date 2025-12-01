import type { VercelRequest, VercelResponse } from '@vercel/node';
import { storage } from '../server/storage';

// Helper to handle CORS
export function setCorsHeaders(res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

// Handle OPTIONS requests for CORS
export function handleCors(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(res);
    res.status(200).end();
    return true;
  }
  setCorsHeaders(res);
  return false;
}

// Serialize transaction amounts to strings for JSON responses
export function serializeTransaction(transaction: any) {
  return {
    ...transaction,
    amount: String(transaction.amount),
    date: transaction.date instanceof Date ? transaction.date : new Date(transaction.date),
  };
}

export function serializeTransactions(transactions: any[]) {
  return transactions.map(serializeTransaction);
}

// Serialize budget amounts to strings
export function serializeBudget(budget: any) {
  return {
    ...budget,
    amount: String(budget.amount),
  };
}

export function serializeBudgets(budgets: any[]) {
  return budgets.map(serializeBudget);
}

// Serialize goal amounts to strings
export function serializeGoal(goal: any) {
  return {
    ...goal,
    targetAmount: String(goal.targetAmount),
    currentAmount: String(goal.currentAmount),
    deadline: goal.deadline instanceof Date ? goal.deadline : (goal.deadline ? new Date(goal.deadline) : null),
  };
}

export function serializeGoals(goals: any[]) {
  return goals.map(serializeGoal);
}

// Serialize vision analysis results
export function serializeVisionAnalysis(visionAnalysis: any) {
  return {
    ...visionAnalysis,
    receiptData: {
      ...visionAnalysis.receiptData,
      amount: String(visionAnalysis.receiptData.amount),
    },
  };
}

// Error handler
export function handleError(res: VercelResponse, error: any, statusCode = 500) {
  console.error('API Error:', error);
  res.status(statusCode).json({ error: error.message || 'Internal Server Error' });
}

// Get storage instance
export { storage };

// Disable caching for API responses
export function setNoCacheHeaders(res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

