import { Router } from 'express';
import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { CROPS_CATALOG, MARKETS_CATALOG } from '../data/catalog.js';
import {
  getWebReferenceForMarketAndCrop,
  WEB_REFERENCE_REPORT_DATE,
} from '../data/webReferencePrices.js';
import { Crop } from '../models/Crop.js';
import { Market } from '../models/Market.js';
import { MarketPrice } from '../models/MarketPrice.js';
import { convertToPricePerKg } from '../utils/units.js';
import { escapeRegex } from '../utils/sanitize.js';

const router = Router();

const getTodayIso = () => new Date().toISOString().slice(0, 10);

const computeMovement = (latest, previous) => {
  if (!latest) {
    return { direction: 'unavailable', diff: null, diffPerKg: null, percentChange: null };
  }
  if (!previous || latest.unit !== previous.unit) {
    return { direction: 'no_previous_data', diff: null, diffPerKg: null, percentChange: null };
  }
  const diff = Number((latest.modalPrice - previous.modalPrice).toFixed(2));
  const latestKg = latest.modalPricePerKg ?? convertToPricePerKg(latest.modalPrice, latest.unit);
  const prevKg = previous.modalPricePerKg ?? convertToPricePerKg(previous.modalPrice, previous.unit);
  const diffPerKg =
    latestKg !== null && prevKg !== null ? Number((latestKg - prevKg).toFixed(2)) : null;
  const percentChange =
    previous.modalPrice > 0
      ? Number(((diff / previous.modalPrice) * 100).toFixed(1))
      : null;
  const direction = diff > 0 ? 'up' : diff < 0 ? 'down' : 'unchanged';
  return { direction, diff, diffPerKg, percentChange };
};

const formatPriceRecord = (record) => ({
  _id: record._id,
  priceDate: record.priceDate,
  minPrice: record.minPrice,
  maxPrice: record.maxPrice,
  modalPrice: record.modalPrice,
  unit: record.unit,
  minPricePerKg: record.minPricePerKg ?? convertToPricePerKg(record.minPrice, record.unit),
  maxPricePerKg: record.maxPricePerKg ?? convertToPricePerKg(record.maxPrice, record.unit),
  modalPricePerKg: record.modalPricePerKg ?? convertToPricePerKg(record.modalPrice, record.unit),
  pricePerKg: record.modalPricePerKg ?? convertToPricePerKg(record.modalPrice, record.unit),
  qualityGrade: record.qualityGrade,
  gradeVerified: record.gradeVerified,
  sourceCode: record.sourceCode,
  sourceName: record.sourceName,
  sourceType: record.sourceType,
  verificationStatus: record.verificationStatus || (record.isManuallyEntered ? 'manual_verified' : 'verified'),
  isManuallyEntered: record.isManuallyEntered,
  isUnverifiedReference: Boolean(record.isUnverifiedReference),
  retrievedAt: record.retrievedAt,
  auditNote: record.auditNote || '',
});

const handleSummary = async (req, res, next) => {
  try {
    const marketSlug = String(req.query.market || 'paravai-madurai').trim().toLowerCase();
    const today = getTodayIso();

    if (getDatabaseStatus().status !== 'connected') {
      const market =
        MARKETS_CATALOG.find((m) => m.slug === marketSlug) || MARKETS_CATALOG[0];
      const useWebRef = env.enableWebReferencePreview;

      const items = CROPS_CATALOG.map((crop) => {
        const ref = useWebRef ? getWebReferenceForMarketAndCrop(market.slug, crop.slug) : null;
        return {
          crop: { ...crop, _id: crop.slug },
          available: Boolean(ref),
          latest: ref ? formatPriceRecord({ ...ref, _id: `ref-${market.slug}-${crop.slug}` }) : null,
          previous: null,
          movement: {
            direction: ref ? 'no_previous_data' : 'unavailable',
            diff: null,
            diffPerKg: null,
            percentChange: null,
          },
        };
      });

      const avail = items.filter((i) => i.available).length;

      return res.json({
        success: true,
        dataMode: useWebRef && avail > 0 ? 'web_reference_preview' : 'database_not_connected',
        isUnverifiedPreview: Boolean(useWebRef && avail > 0),
        today,
        market: { ...market, _id: market.slug },
        lastRetrievedAt: useWebRef && avail > 0 ? '2026-12-22T13:38:00.000Z' : null,
        latestReportingDate: useWebRef && avail > 0 ? WEB_REFERENCE_REPORT_DATE : null,
        isDelayed: false,
        availableCount: avail,
        totalCrops: CROPS_CATALOG.length,
        message:
          useWebRef && avail > 0
            ? 'Showing clearly labeled unverified public web tracker ranges for local UI preview (NOT official AGMARKNET API data).'
            : 'Database is not connected yet. Verified wholesale market prices are currently unavailable.',
        items,
        highlights: { increases: [], decreases: [] },
      });
    }

    const market =
      (mongoose.isValidObjectId(marketSlug)
        ? await Market.findById(marketSlug).lean()
        : await Market.findOne({ slug: marketSlug, isActive: true }).lean()) ||
      (await Market.findOne({ isDefault: true, isActive: true }).lean());

    if (!market) {
      return res.status(404).json({ success: false, message: 'Selected market not found.' });
    }

    const crops = await Crop.find({ isActive: true }).sort({ category: 1, nameEn: 1 }).lean();

    const allPrices = await MarketPrice.find({
      marketId: market._id,
      qualityGrade: 'all',
      verificationStatus: { $in: ['verified', 'manual_verified'] },
    })
      .sort({ priceDate: -1, retrievedAt: -1 })
      .lean();

    const byCrop = new Map();
    for (const p of allPrices) {
      const key = String(p.cropId);
      if (!byCrop.has(key)) byCrop.set(key, []);
      byCrop.get(key).push(p);
    }

    let lastRetrievedAt = null;
    let latestReportingDate = null;

    const items = crops.map((crop) => {
      const records = byCrop.get(String(crop._id)) || [];
      const latest = records[0] || null;
      const previous = latest
        ? records.find((r) => r.priceDate < latest.priceDate && r.unit === latest.unit) || null
        : null;

      if (latest) {
        if (!lastRetrievedAt || latest.retrievedAt > lastRetrievedAt) lastRetrievedAt = latest.retrievedAt;
        if (!latestReportingDate || latest.priceDate > latestReportingDate) latestReportingDate = latest.priceDate;
      }

      return {
        crop,
        available: Boolean(latest),
        latest: latest ? formatPriceRecord(latest) : null,
        previous: previous ? formatPriceRecord(previous) : null,
        movement: computeMovement(latest, previous),
      };
    });

    const withMovement = items.filter((item) => item.available && item.movement.diff !== null);
    const increases = [...withMovement]
      .filter((item) => item.movement.direction === 'up')
      .sort((a, b) => (b.movement.percentChange || 0) - (a.movement.percentChange || 0))
      .slice(0, 5);
    const decreases = [...withMovement]
      .filter((item) => item.movement.direction === 'down')
      .sort((a, b) => (a.movement.percentChange || 0) - (b.movement.percentChange || 0))
      .slice(0, 5);

    return res.json({
      success: true,
      dataMode: 'database',
      today,
      market,
      lastRetrievedAt,
      latestReportingDate,
      isDelayed: Boolean(latestReportingDate && latestReportingDate < today),
      availableCount: items.filter((i) => i.available).length,
      totalCrops: items.length,
      items,
      highlights: { increases, decreases },
    });
  } catch (err) {
    return next(err);
  }
};

router.get('/summary', handleSummary);
router.get('/today', handleSummary);

/**
 * Helper for category-specific endpoints:
 * GET /api/prices/vegetables
 * GET /api/prices/fruits
 */
const handleCategoryPrices = (category) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  const search = String(req.query.search || '').trim().toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));

  res.json = (payload) => {
    if (!payload?.success || !Array.isArray(payload.items)) {
      return originalJson(payload);
    }
    let filtered = payload.items.filter((item) => item.crop.category === category);
    if (search) {
      filtered = filtered.filter(
        (item) =>
          item.crop.nameEn.toLowerCase().includes(search) ||
          item.crop.nameTa.toLowerCase().includes(search) ||
          item.crop.slug.toLowerCase().includes(search)
      );
    }
    const total = filtered.length;
    const paged = filtered.slice((page - 1) * limit, page * limit);
    return originalJson({
      ...payload,
      category,
      page,
      limit,
      total,
      availableCount: filtered.filter((i) => i.available).length,
      totalCrops: total,
      items: paged,
    });
  };
  return handleSummary(req, res, next);
};

router.get('/vegetables', handleCategoryPrices('vegetable'));
router.get('/fruits', handleCategoryPrices('fruit'));

/**
 * GET /api/prices/market/:id — all available verified prices for a market
 */
router.get('/market/:id', async (req, res, next) => {
  req.query.market = req.params.id;
  return handleSummary(req, res, next);
});

/**
 * GET /api/prices/history?commodity=tomato&market=paravai-madurai&days=30&from=YYYY-MM-DD&to=YYYY-MM-DD
 */
router.get('/history', async (req, res, next) => {
  try {
    const commoditySlug = String(req.query.commodity || req.query.crop || 'tomato').trim().toLowerCase();
    const marketSlug = String(req.query.market || 'paravai-madurai').trim().toLowerCase();
    const daysParam = String(req.query.days || '30');
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();

    if (getDatabaseStatus().status !== 'connected') {
      const crop = CROPS_CATALOG.find((c) => c.slug === commoditySlug) || CROPS_CATALOG[0];
      const market = MARKETS_CATALOG.find((m) => m.slug === marketSlug) || MARKETS_CATALOG[0];
      return res.json({
        success: true,
        dataMode: 'database_not_connected',
        crop: { ...crop, _id: crop.slug },
        market: { ...market, _id: market.slug },
        records: [],
        message: 'Historical market price records are currently unavailable (database not connected).',
      });
    }

    const crop = mongoose.isValidObjectId(commoditySlug)
      ? await Crop.findById(commoditySlug).lean()
      : await Crop.findOne({ slug: commoditySlug }).lean();
    const market = mongoose.isValidObjectId(marketSlug)
      ? await Market.findById(marketSlug).lean()
      : await Market.findOne({ slug: marketSlug }).lean();

    if (!crop || !market) {
      return res.status(404).json({ success: false, message: 'Commodity or market not found.' });
    }

    const filter = {
      cropId: crop._id,
      marketId: market._id,
      qualityGrade: 'all',
      verificationStatus: { $in: ['verified', 'manual_verified'] },
    };

    const dateFilter = {};
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) dateFilter.$gte = from;
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) dateFilter.$lte = to;
    if (!from && daysParam !== 'all') {
      const n = Number(daysParam);
      if (Number.isFinite(n) && n > 0) {
        const d = new Date(`${getTodayIso()}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() - n);
        dateFilter.$gte = d.toISOString().slice(0, 10);
      }
    }
    if (Object.keys(dateFilter).length > 0) filter.priceDate = dateFilter;

    const rawRecords = await MarketPrice.find(filter)
      .sort({ priceDate: -1, retrievedAt: -1 })
      .limit(365)
      .lean();

    const records = rawRecords.map(formatPriceRecord);

    return res.json({
      success: true,
      dataMode: 'database',
      crop,
      market,
      count: records.length,
      records,
    });
  } catch (err) {
    return next(err);
  }
});

const handleCropDetail = async (req, res, next) => {
  try {
    const slugOrId = String(req.params.slug || req.params.id || '').trim().toLowerCase();
    const marketSlug = String(req.query.market || 'paravai-madurai').trim().toLowerCase();
    const today = getTodayIso();

    if (getDatabaseStatus().status !== 'connected') {
      const crop = CROPS_CATALOG.find((c) => c.slug === slugOrId);
      if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });
      const market = MARKETS_CATALOG.find((m) => m.slug === marketSlug) || MARKETS_CATALOG[0];
      const ref = env.enableWebReferencePreview
        ? getWebReferenceForMarketAndCrop(market.slug, crop.slug)
        : null;
      return res.json({
        success: true,
        dataMode: ref ? 'web_reference_preview' : 'database_not_connected',
        isUnverifiedPreview: Boolean(ref),
        today,
        crop: { ...crop, _id: crop.slug },
        market: { ...market, _id: market.slug },
        available: Boolean(ref),
        latest: ref ? formatPriceRecord({ ...ref, _id: `ref-${market.slug}-${crop.slug}` }) : null,
        previous: null,
        movement: {
          direction: ref ? 'no_previous_data' : 'unavailable',
          diff: null,
          diffPerKg: null,
          percentChange: null,
        },
        isDelayed: false,
        qualityGrades: {
          available: false,
          message: 'Quality-wise price information is not available from this source.',
          grades: [],
        },
        history7Days: [],
        history30Days: [],
      });
    }

    const crop = mongoose.isValidObjectId(slugOrId)
      ? await Crop.findById(slugOrId).lean()
      : await Crop.findOne({ slug: slugOrId, isActive: true }).lean();
    if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });

    const market =
      (mongoose.isValidObjectId(marketSlug)
        ? await Market.findById(marketSlug).lean()
        : await Market.findOne({ slug: marketSlug, isActive: true }).lean()) ||
      (await Market.findOne({ isDefault: true, isActive: true }).lean());
    if (!market) return res.status(404).json({ success: false, message: 'Market not found.' });

    const records = await MarketPrice.find({
      cropId: crop._id,
      marketId: market._id,
      qualityGrade: 'all',
      verificationStatus: { $in: ['verified', 'manual_verified'] },
    })
      .sort({ priceDate: -1, retrievedAt: -1 })
      .limit(90)
      .lean();

    const latest = records[0] || null;
    const previous = latest
      ? records.find((r) => r.priceDate < latest.priceDate && r.unit === latest.unit) || null
      : null;

    let verifiedGrades = [];
    if (latest) {
      verifiedGrades = await MarketPrice.find({
        cropId: crop._id,
        marketId: market._id,
        priceDate: latest.priceDate,
        qualityGrade: { $in: ['A', 'B', 'C'] },
        gradeVerified: true,
        verificationStatus: { $in: ['verified', 'manual_verified'] },
      })
        .sort({ qualityGrade: 1 })
        .lean();
    }

    const todayDate = new Date(`${today}T00:00:00Z`);
    const daysAgoIso = (days) => {
      const d = new Date(todayDate);
      d.setUTCDate(d.getUTCDate() - days);
      return d.toISOString().slice(0, 10);
    };

    const cutoff7 = daysAgoIso(7);
    const cutoff30 = daysAgoIso(30);

    const uniqueByDate = new Map();
    for (const r of records) {
      if (latest && r.unit !== latest.unit) continue;
      if (!uniqueByDate.has(r.priceDate)) uniqueByDate.set(r.priceDate, formatPriceRecord(r));
    }
    const sortedHistory = [...uniqueByDate.values()].sort((a, b) =>
      a.priceDate.localeCompare(b.priceDate)
    );

    return res.json({
      success: true,
      dataMode: 'database',
      today,
      crop,
      market,
      available: Boolean(latest),
      latest: latest ? formatPriceRecord(latest) : null,
      previous: previous ? formatPriceRecord(previous) : null,
      movement: computeMovement(latest, previous),
      isDelayed: Boolean(latest && latest.priceDate < today),
      qualityGrades: {
        available: verifiedGrades.length > 0,
        message:
          verifiedGrades.length > 0
            ? ''
            : 'Quality-wise price information is not available from this source.',
        grades: verifiedGrades.map(formatPriceRecord),
      },
      history7Days: sortedHistory.filter((r) => r.priceDate >= cutoff7),
      history30Days: sortedHistory.filter((r) => r.priceDate >= cutoff30),
    });
  } catch (err) {
    return next(err);
  }
};

router.get('/crop/:slug', handleCropDetail);
router.get('/commodity/:id', handleCropDetail);

const handleCompare = async (req, res, next) => {
  try {
    const slug = String(req.params.slug || req.query.commodity || req.query.crop || 'tomato')
      .trim()
      .toLowerCase();
    const districtFilter = String(req.query.district || '').trim().toLowerCase();
    const dateFilter = String(req.query.date || '').trim();

    if (getDatabaseStatus().status !== 'connected') {
      const crop = CROPS_CATALOG.find((c) => c.slug === slug);
      if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });
      let list = MARKETS_CATALOG;
      if (districtFilter) {
        list = list.filter((m) => m.districtEn.toLowerCase() === districtFilter);
      }
      const mapped = list.map((m) => {
        const ref = env.enableWebReferencePreview
          ? getWebReferenceForMarketAndCrop(m.slug, crop.slug)
          : null;
        return {
          market: { ...m, _id: m.slug },
          available: Boolean(ref),
          latest: ref ? formatPriceRecord({ ...ref, _id: `ref-${m.slug}-${crop.slug}` }) : null,
          comparable: Boolean(ref),
          samePeriod: Boolean(ref),
        };
      });
      const rankable = mapped
        .filter((r) => r.available)
        .sort((a, b) => b.latest.modalPrice - a.latest.modalPrice);

      return res.json({
        success: true,
        dataMode: rankable.length > 0 ? 'web_reference_preview' : 'database_not_connected',
        isUnverifiedPreview: rankable.length > 0,
        crop: { ...crop, _id: crop.slug },
        comparisonUnit: rankable.length > 0 ? 'kg' : crop.defaultUnit,
        markets: mapped,
        bestMarket: rankable[0] || null,
      });
    }

    const crop = mongoose.isValidObjectId(slug)
      ? await Crop.findById(slug).lean()
      : await Crop.findOne({ slug, isActive: true }).lean();
    if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });

    const mQuery = { isActive: true };
    if (districtFilter) mQuery.districtEn = new RegExp(`^${escapeRegex(districtFilter)}$`, 'i');
    const markets = await Market.find(mQuery)
      .sort({ isDefault: -1, districtEn: 1, nameEn: 1 })
      .lean();

    const rows = [];
    for (const market of markets) {
      const pQuery = {
        cropId: crop._id,
        marketId: market._id,
        qualityGrade: 'all',
        verificationStatus: { $in: ['verified', 'manual_verified'] },
      };
      if (dateFilter && /^\d{4}-\d{2}-\d{2}$/.test(dateFilter)) {
        pQuery.priceDate = dateFilter;
      }
      const latest = await MarketPrice.findOne(pQuery)
        .sort({ priceDate: -1, retrievedAt: -1 })
        .lean();
      rows.push({
        market,
        available: Boolean(latest),
        latest: latest ? formatPriceRecord(latest) : null,
      });
    }

    const unitCounts = new Map();
    for (const row of rows) {
      if (row.latest) unitCounts.set(row.latest.unit, (unitCounts.get(row.latest.unit) || 0) + 1);
    }
    let comparisonUnit = crop.defaultUnit;
    let maxCount = 0;
    for (const [unit, count] of unitCounts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        comparisonUnit = unit;
      }
    }

    const comparableDates = rows
      .filter((r) => r.latest && r.latest.unit === comparisonUnit)
      .map((r) => r.latest.priceDate)
      .sort();
    const newestDate = comparableDates[comparableDates.length - 1] || null;

    const enriched = rows.map((r) => ({
      ...r,
      comparable: Boolean(r.latest && r.latest.unit === comparisonUnit),
      samePeriod: Boolean(r.latest && newestDate && r.latest.priceDate === newestDate),
    }));

    const rankable = enriched
      .filter((r) => r.comparable && r.samePeriod)
      .sort((a, b) => b.latest.modalPrice - a.latest.modalPrice);

    return res.json({
      success: true,
      dataMode: 'database',
      crop,
      comparisonUnit,
      latestComparisonDate: newestDate,
      markets: enriched,
      bestMarket: rankable[0] || null,
    });
  } catch (err) {
    return next(err);
  }
};

router.get('/compare', handleCompare);
router.get('/compare/:slug', handleCompare);

export default router;
