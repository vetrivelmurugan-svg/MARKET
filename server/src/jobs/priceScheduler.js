import cron from 'node-cron';
import { env } from '../config/env.js';
import { runOfficialPriceSync } from '../services/priceSyncService.js';
import { logger } from '../utils/logger.js';

let isJobRunning = false;
let scheduledTask = null;

export const getSchedulerStatus = () => ({
  enabled: env.enableAutoSync,
  cronExpression: env.priceSyncCron,
  active: Boolean(scheduledTask),
  running: isJobRunning,
  cadenceNote: 'Checks approved official source periodically (not every-second live streaming).',
});

export const startPriceScheduler = (io) => {
  if (!env.enableAutoSync) {
    logger.info('Automatic price scheduler is disabled via ENABLE_AUTO_SYNC=false.');
    return;
  }

  if (!cron.validate(env.priceSyncCron)) {
    logger.error(`Invalid PRICE_SYNC_CRON expression: "${env.priceSyncCron}". Scheduler not started.`);
    return;
  }

  scheduledTask = cron.schedule(env.priceSyncCron, async () => {
    if (isJobRunning) {
      logger.warn('Previous price sync job is still running — skipping overlapping run.');
      return;
    }
    isJobRunning = true;
    try {
      logger.info('Running scheduled official market-price check...');
      await runOfficialPriceSync({ triggerType: 'scheduled', io });
    } finally {
      isJobRunning = false;
    }
  });

  logger.info(`Price update scheduler active with cron "${env.priceSyncCron}".`);

  // Run one safe initial sync shortly after startup when DB + official API key are configured
  if (env.mongodbUri && env.dataGovInApiKey) {
    setTimeout(async () => {
      if (isJobRunning) return;
      isJobRunning = true;
      try {
        logger.info('Running startup official market-price check...');
        await runOfficialPriceSync({ triggerType: 'startup', io });
      } finally {
        isJobRunning = false;
      }
    }, 3000);
  }
};

