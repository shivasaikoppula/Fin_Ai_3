import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, storage, serializeTransaction, serializeVisionAnalysis, handleError } from '../_utils';
import { parseMultipartFormData } from '../_upload-utils';
import { analyzeReceiptWithVision, detectFraudIndicatorsFromReceipt } from '../../server/vision-analysis';
import { categorizeTransaction } from '../../server/fraud-detection';
import { detectFraud } from '../../server/fraud-detection';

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
      return res.status(400).json({ error: 'No image file uploaded' });
    }

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    // Ensure user exists
    let screenshotUser = await storage.getUser(userId);
    if (!screenshotUser) {
      await storage.createUser({
        username: userId,
        password: '',
        email: `${userId}@demo.local`,
      }, userId);
    }

    // Convert image to base64 for vision analysis
    const imageBase64 = file.buffer.toString('base64');
    const geminiApiKey = process.env.GOOGLE_GEMINI_API_KEY;

    // Analyze receipt using Gemini vision (OCR/NER)
    const visionAnalysis = await analyzeReceiptWithVision(imageBase64, geminiApiKey);
    const receiptData = visionAnalysis.receiptData;

    // Detect fraud indicators from extracted data
    const fraudIndicators = detectFraudIndicatorsFromReceipt(receiptData);
    let isFraudulentFromVision = fraudIndicators.length > 0;

    // Use detected transaction type from OCR
    const detectedType = receiptData.transactionType || 'expense';

    const transactionData = {
      userId,
      date: new Date(receiptData.date),
      amount: receiptData.amount.toString(),
      merchant: receiptData.merchant,
      category: categorizeTransaction(receiptData.merchant, receiptData.amount),
      type: detectedType as 'income' | 'expense',
      description: `Receipt scan - Confidence: ${receiptData.confidence}%`,
      location: null,
      accountId: null,
      isFraudulent: isFraudulentFromVision,
      fraudReason: fraudIndicators.length > 0 ? fraudIndicators[0] : null,
    };

    // Additional fraud check using rule-based system
    const recentTransactions = await storage.getTransactionsByUser(userId);
    const fraudCheck = await detectFraud(transactionData, recentTransactions);

    // Combine fraud detection results
    if (fraudCheck.isFraudulent) {
      transactionData.isFraudulent = true;
      transactionData.fraudReason = (fraudCheck.reason as string) || null;
    }

    // Auto-create transaction if we have valid OCR data
    let transaction = null;
    const isValidOCR = receiptData.amount > 0 &&
                       receiptData.merchant !== 'Receipt Transaction' &&
                       receiptData.merchant !== 'Unknown' &&
                       (receiptData.confidence || 0) >= 50;

    if (isValidOCR) {
      transaction = await storage.createTransaction(transactionData);
    }

    res.status(201).json({
      transaction: transaction ? serializeTransaction(transaction) : null,
      transactionType: detectedType,
      isFraudulent: transactionData.isFraudulent,
      fraudReason: transactionData.fraudReason,
      visionAnalysis: serializeVisionAnalysis(visionAnalysis),
      fraudCheck,
      fraudIndicators,
      message: transaction
        ? (transactionData.isFraudulent
            ? `⚠️ Fraud indicators detected: ${transactionData.fraudReason}`
            : `✓ ${detectedType === 'income' ? 'Received' : 'Paid'} ₹${receiptData.amount} - Transaction saved`)
        : 'Could not extract amount from receipt',
    });
  } catch (error: any) {
    handleError(res, error, 400);
  }
}

