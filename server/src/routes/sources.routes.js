import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { PRICE_SOURCES_CATALOG } from '../data/catalog.js';
import { PriceSource } from '../models/PriceSource.js';
import { getSchedulerStatus } from '../jobs/priceScheduler.js';

const router = Router();

router.get('/status', async (_req, res, next) => {
  try {
    const dbStatus = getDatabaseStatus();
    let sources = [];

    if (dbStatus.status === 'connected') {
      sources = await PriceSource.find().sort({ providerType: 1, code: 1 }).lean();
    } else {
      sources = PRICE_SOURCES_CATALOG.map((s) => ({
        ...s,
        lastAttemptAt: null,
        lastSuccessAt: null,
        lastStatus: s.code === 'data_gov_in_agmarknet' && !env.dataGovInApiKey ? 'skipped' : 'never_run',
        lastMessage:
          s.code === 'data_gov_in_agmarknet'
            ? env.dataGovInApiKey
              ? 'API key configured; connect MongoDB to start storing verified records.'
              : 'DATA_GOV_IN_API_KEY is not set in server/.env.'
            : s.notes,
      }));
    }

    const enriched = sources.map((s) => ({
      code: s.code,
      sourceName: s.name,
      sourceType: s.providerType,
      enabled: s.enabled,
      requiresApiKey: s.requiresApiKey,
      connectionStatus:
        s.code === 'data_gov_in_agmarknet'
          ? env.dataGovInApiKey && dbStatus.status === 'connected'
            ? 'configured'
            : 'not_configured'
          : s.providerType === 'manual_admin'
          ? dbStatus.status === 'connected'
            ? 'ready'
            : 'database_required'
          : 'unavailable',
      updateFrequency: s.updateFrequencyLabel,
      lastSuccessfulFetch: s.lastSuccessAt || null,
      lastAttemptAt: s.lastAttemptAt || null,
      lastStatus: s.lastStatus || 'never_run',
      lastError: s.lastStatus === 'failed' ? s.lastMessage : null,
      notes: s.notes,
    }));

    return res.json({
      success: true,
      database: dbStatus,
      scheduler: getSchedulerStatus(),
      sources: enriched,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

