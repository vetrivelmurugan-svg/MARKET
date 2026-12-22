import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { CROPS_CATALOG, MARKETS_CATALOG, PRICE_SOURCES_CATALOG } from '../data/catalog.js';
import { TAMIL_NADU_DISTRICTS, findDistrictByIdentifier } from '../data/districts.js';
import { District } from '../models/District.js';
import { Crop } from '../models/Crop.js';
import { Market } from '../models/Market.js';
import { PriceSource } from '../models/PriceSource.js';
import { Administrator } from '../models/Administrator.js';
import { logger } from '../utils/logger.js';

/**
 * Seeds ONLY catalog metadata (crops, markets, approved sources) and optional
 * initial admin account from .env. NEVER seeds fake market prices.
 */
const runSeed = async () => {
  const result = await connectDatabase();
  if (!result.connected) {
    logger.error('Cannot run seed script without a working MONGODB_URI in server/.env');
    process.exit(1);
  }

  const districtIdBySlug = new Map();
  for (const dist of TAMIL_NADU_DISTRICTS) {
    const doc = await District.findOneAndUpdate(
      { slug: dist.slug },
      { $setOnInsert: dist },
      { upsert: true, new: true }
    );
    districtIdBySlug.set(dist.slug, doc._id);
  }
  logger.info(`Ensured ${TAMIL_NADU_DISTRICTS.length} Tamil Nadu districts exist.`);

  for (const crop of CROPS_CATALOG) {
    await Crop.findOneAndUpdate(
      { slug: crop.slug },
      { $setOnInsert: crop },
      { upsert: true, new: true }
    );
  }
  logger.info(`Ensured ${CROPS_CATALOG.length} crops exist.`);

  for (const market of MARKETS_CATALOG) {
    const matched = findDistrictByIdentifier(market.districtEn);
    const districtId = matched ? districtIdBySlug.get(matched.slug) || null : null;
    await Market.findOneAndUpdate(
      { slug: market.slug },
      { $setOnInsert: { ...market, districtId } },
      { upsert: true, new: true }
    );
  }
  logger.info(`Ensured ${MARKETS_CATALOG.length} markets exist.`);

  for (const source of PRICE_SOURCES_CATALOG) {
    await PriceSource.findOneAndUpdate(
      { code: source.code },
      {
        $setOnInsert: {
          ...source,
          resourceId:
            source.code === 'data_gov_in_agmarknet'
              ? env.dataGovInResourceId || source.resourceId
              : source.resourceId,
        },
      },
      { upsert: true, new: true }
    );
  }
  logger.info(`Ensured ${PRICE_SOURCES_CATALOG.length} price sources exist.`);

  if (env.seedAdminEmail && env.seedAdminPassword) {
    const existing = await Administrator.findOne({ email: env.seedAdminEmail.toLowerCase() });
    if (!existing) {
      const passwordHash = await bcrypt.hash(env.seedAdminPassword, 12);
      await Administrator.create({
        name: env.seedAdminName,
        email: env.seedAdminEmail.toLowerCase(),
        passwordHash,
        role: 'admin',
      });
      logger.info(`Created initial administrator: ${env.seedAdminEmail}`);
    } else {
      logger.info(`Administrator already exists: ${env.seedAdminEmail}`);
    }
  } else {
    logger.warn('SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set — skipped creating admin account.');
  }

  await mongoose.disconnect();
  logger.info('Seed completed cleanly (no fake prices were inserted).');
};

runSeed().catch((err) => {
  logger.error('Seed failed:', err.message);
  process.exit(1);
});

