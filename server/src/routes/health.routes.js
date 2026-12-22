import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { getSchedulerStatus } from '../jobs/priceScheduler.js';

const router = Router();

router.get('/', (_req, res) => {
  res.json({
    success: true,
    service: 'Vivasayi Connect API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: env.nodeEnv,
    database: getDatabaseStatus(),
    dataSource: {
      provider: 'AGMARKNET via data.gov.in (OGD India)',
      apiKeyConfigured: Boolean(env.dataGovInApiKey),
    },
    scheduler: getSchedulerStatus(),
    authConfigured: Boolean(env.jwtSecret),
  });
});

export default router;
