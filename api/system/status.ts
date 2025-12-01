import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleCors, setNoCacheHeaders, handleError } from '../../_utils';
import { getPretrainedPatterns } from '../../server/dataset-initialization';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return;
  setNoCacheHeaders(res);

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const apiKey = process.env.GOOGLE_GEMINI_API_KEY;
    const datasetPatterns = getPretrainedPatterns();

    res.json({
      geminiApiConfigured: !!apiKey,
      geminiApiKeyPresent: apiKey ? 'configured' : 'not_configured',
      datasetTrained: !!datasetPatterns,
      datasetInfo: datasetPatterns ? {
        totalTransactionsAnalyzed: datasetPatterns.totalTransactionsAnalyzed,
        patternsLearned: datasetPatterns.patterns.length,
        fraudPercentage: datasetPatterns.fraudPercentage.toFixed(2) + '%',
        lastUpdated: datasetPatterns.lastUpdated,
        highRiskMerchants: datasetPatterns.highRiskMerchants.length,
        commonFraudIndicators: datasetPatterns.commonFraudIndicators.length,
      } : null,
      message: datasetPatterns
        ? `System ready: Gemini API ${apiKey ? 'active' : 'inactive'}, IEEE dataset loaded with ${datasetPatterns.totalTransactionsAnalyzed} transactions analyzed`
        : `System ready: Gemini API ${apiKey ? 'active' : 'inactive'}, No pretrained dataset (add ieee-fraud-detection.zip to enable)`,
    });
  } catch (error: any) {
    handleError(res, error);
  }
}

