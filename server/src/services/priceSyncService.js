import { getDatabaseStatus } from '../config/database.js';
import { Crop } from '../models/Crop.js';
import { Market } from '../models/Market.js';
import { MarketPrice } from '../models/MarketPrice.js';
import { PriceSource } from '../models/PriceSource.js';
import { UpdateLog } from '../models/UpdateLog.js';
import { logger } from '../utils/logger.js';
import { normalizePriceFields } from '../utils/units.js';
import { DataGovInAdapter } from './dataSources/dataGovInAdapter.js';

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Converts data.gov.in arrival_date ("DD/MM/YYYY" or "YYYY-MM-DD") into "YYYY-MM-DD".
 */
const parseOfficialDate = (raw) => {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const ddmmyyyy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
};

/**
 * Maps official AGMARKNET/data.gov.in unit strings.
 * AGMARKNET daily prices are typically reported in Rs/Quintal.
 */
const parseUnit = (rawUnit) => {
  const u = normalizeText(rawUnit);
  if (u.includes('kg') || u.includes('kilogram')) return 'kg';
  if (u.includes('tonne') || u.includes('ton')) return 'tonne';
  return 'quintal';
};

const parsePrice = (raw) => {
  const num = Number(String(raw ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) && num > 0 ? num : null;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const retryOnce = async (fn) => {
  try {
    return await fn();
  } catch (err) {
    logger.warn(`Data source fetch failed (${err.message}). Retrying in 2 seconds...`);
    await sleep(2000);
    return fn();
  }
};

export const runOfficialPriceSync = async ({
  triggerType = 'scheduled',
  triggeredBy = null,
  io = null,
} = {}) => {
  const startedAt = new Date();
  const sourceCode = 'data_gov_in_agmarknet';

  if (getDatabaseStatus().status !== 'connected') {
    logger.info('Skipping price sync: MongoDB is not connected.');
    return {
      status: 'skipped',
      reason: 'MongoDB is not connected.',
      recordsFetched: 0,
      recordsSaved: 0,
    };
  }

  const sourceDoc = await PriceSource.findOne({ code: sourceCode });
  if (sourceDoc && !sourceDoc.enabled) {
    const log = await UpdateLog.create({
      sourceCode,
      triggerType,
      status: 'skipped',
      startedAt,
      finishedAt: new Date(),
      message: 'Official data source is disabled in Admin settings.',
      triggeredBy,
    });
    return { status: 'skipped', reason: log.message, log };
  }

  const adapter = new DataGovInAdapter(sourceDoc?.resourceId || undefined);

  try {
    // Paginate through official Tamil Nadu daily records (up to 2,000 rows per run)
    const allRawRecords = [];
    const pageSize = 500;
    const maxPages = 4;
    let skippedReason = null;

    for (let page = 0; page < maxPages; page += 1) {
      const pageResult = await retryOnce(() =>
        adapter.fetchRawRecords({
          state: 'Tamil Nadu',
          limit: pageSize,
          offset: page * pageSize,
        })
      );

      if (pageResult.skipped) {
        skippedReason = pageResult.reason;
        break;
      }

      const batch = pageResult.records || [];
      allRawRecords.push(...batch);
      if (batch.length < pageSize || allRawRecords.length >= (pageResult.total || 0)) {
        break;
      }
    }

    const result = skippedReason
      ? { skipped: true, reason: skippedReason, records: [] }
      : { skipped: false, records: allRawRecords };

    if (result.skipped) {
      await PriceSource.findOneAndUpdate(
        { code: sourceCode },
        { lastAttemptAt: startedAt, lastStatus: 'skipped', lastMessage: result.reason }
      );
      const log = await UpdateLog.create({
        sourceCode,
        triggerType,
        status: 'skipped',
        startedAt,
        finishedAt: new Date(),
        message: result.reason,
        triggeredBy,
      });
      return { status: 'skipped', reason: result.reason, log };
    }

    const [crops, markets] = await Promise.all([
      Crop.find({ isActive: true }).lean(),
      Market.find({ isActive: true }).lean(),
    ]);

    const cropByName = new Map();
    for (const crop of crops) {
      cropByName.set(normalizeText(crop.nameEn), crop);
      for (const alias of crop.agmarknetNames || []) {
        cropByName.set(normalizeText(alias), crop);
      }
    }

    const marketByName = new Map();
    for (const market of markets) {
      marketByName.set(normalizeText(market.nameEn), market);
      for (const alias of market.agmarknetMarketNames || []) {
        marketByName.set(normalizeText(alias), market);
      }
    }

    let recordsSaved = 0;
    let recordsSkippedDuplicate = 0;
    let recordsRejectedInvalid = 0;

    for (const raw of result.records) {
      const commodityName = String(raw.commodity || raw.Commodity || '').trim();
      const marketName = String(raw.market || raw.Market || '').trim();
      const districtName = String(raw.district || raw.District || '').trim();

      if (!commodityName || !marketName) {
        recordsRejectedInvalid += 1;
        continue;
      }

      let crop = cropByName.get(normalizeText(commodityName));
      let market = marketByName.get(normalizeText(marketName));

      // Dynamic discovery for official Tamil Nadu commodities & markets not yet in catalog
      if (!crop) {
        const autoSlug = normalizeText(commodityName).replace(/\s+/g, '-').slice(0, 55);
        if (autoSlug) {
          crop = await Crop.findOneAndUpdate(
            { slug: autoSlug },
            {
              $setOnInsert: {
                slug: autoSlug,
                nameEn: commodityName,
                nameTa: commodityName,
                category: 'agricultural',
                defaultUnit: parseUnit(raw.unit || raw.Unit || 'Quintal'),
                imageUrl: '',
                agmarknetNames: [commodityName],
                sourceIdentifiers: [sourceCode],
                autoDiscovered: true,
                isActive: true,
              },
            },
            { upsert: true, new: true }
          ).lean();
          cropByName.set(normalizeText(commodityName), crop);
        }
      }

      if (!market && districtName) {
        const autoMarketSlug = `${normalizeText(marketName)}-${normalizeText(districtName)}`
          .replace(/\s+/g, '-')
          .slice(0, 75);
        if (autoMarketSlug) {
          market = await Market.findOneAndUpdate(
            { slug: autoMarketSlug },
            {
              $setOnInsert: {
                slug: autoMarketSlug,
                nameEn: `${marketName} Market`,
                nameTa: `${marketName} சந்தை`,
                districtEn: districtName,
                districtTa: districtName,
                state: String(raw.state || raw.State || 'Tamil Nadu').trim(),
                marketType: 'wholesale',
                agmarknetMarketNames: [marketName],
                isDefault: false,
                isActive: true,
              },
            },
            { upsert: true, new: true }
          ).lean();
          marketByName.set(normalizeText(marketName), market);
        }
      }

      if (!crop || !market) {
        recordsRejectedInvalid += 1;
        continue;
      }

      const priceDate = parseOfficialDate(raw.arrival_date || raw.Arrival_Date);
      const minPrice = parsePrice(raw.min_price ?? raw.Min_Price);
      const maxPrice = parsePrice(raw.max_price ?? raw.Max_Price);
      const modalPrice = parsePrice(raw.modal_price ?? raw.Modal_Price);

      if (!priceDate || !minPrice || !maxPrice || !modalPrice || minPrice > maxPrice) {
        recordsRejectedInvalid += 1;
        continue;
      }

      const safeModal = Math.min(Math.max(modalPrice, minPrice), maxPrice);
      const unit = parseUnit(raw.unit || raw.Unit || 'Quintal');
      const perKg = normalizePriceFields({ minPrice, maxPrice, modalPrice: safeModal, unit });
      const sourceRecordRef = `${raw.state || 'Tamil Nadu'}|${raw.district || market.districtEn}|${marketName}|${commodityName}|${priceDate}`;

      const exists = await MarketPrice.exists({
        cropId: crop._id,
        marketId: market._id,
        priceDate,
        unit,
        qualityGrade: 'all',
        sourceCode,
      });

      if (exists) {
        recordsSkippedDuplicate += 1;
        continue;
      }

      await MarketPrice.create({
        cropId: crop._id,
        marketId: market._id,
        priceDate,
        minPrice,
        maxPrice,
        modalPrice: safeModal,
        unit,
        ...perKg,
        qualityGrade: 'all',
        gradeVerified: false,
        sourceCode,
        sourceName: 'AGMARKNET (data.gov.in)',
        sourceType: 'official_verified',
        verificationStatus: 'verified',
        sourceRecordRef,
        isManuallyEntered: false,
        retrievedAt: new Date(),
      });
      recordsSaved += 1;
    }

    const status = recordsRejectedInvalid > 0 && recordsSaved === 0 ? 'partial' : 'success';
    const message = `Fetched ${result.records.length} records: saved ${recordsSaved} new, skipped ${recordsSkippedDuplicate} duplicates, rejected ${recordsRejectedInvalid} invalid.`;

    await PriceSource.findOneAndUpdate(
      { code: sourceCode },
      {
        lastAttemptAt: startedAt,
        lastSuccessAt: new Date(),
        lastStatus: status,
        lastMessage: message,
      }
    );

    const log = await UpdateLog.create({
      sourceCode,
      triggerType,
      status,
      startedAt,
      finishedAt: new Date(),
      recordsFetched: result.records.length,
      recordsSaved,
      recordsSkippedDuplicate,
      recordsRejectedInvalid,
      message,
      triggeredBy,
    });

    if (recordsSaved > 0 && io) {
      io.emit('prices:updated', {
        sourceCode,
        recordsSaved,
        updatedAt: new Date().toISOString(),
      });
    }

    logger.info(`[PriceSync] ${message}`);
    return { status, recordsFetched: result.records.length, recordsSaved, log };
  } catch (err) {
    const errorMsg = err.message || 'Unknown sync error';
    await PriceSource.findOneAndUpdate(
      { code: sourceCode },
      { lastAttemptAt: startedAt, lastStatus: 'failed', lastMessage: errorMsg }
    );
    const log = await UpdateLog.create({
      sourceCode,
      triggerType,
      status: 'failed',
      startedAt,
      finishedAt: new Date(),
      message: 'Failed to retrieve official market prices.',
      errorDetails: errorMsg,
      triggeredBy,
    });
    logger.error(`[PriceSync] Failed: ${errorMsg}`);
    return { status: 'failed', reason: errorMsg, log };
  }
};

