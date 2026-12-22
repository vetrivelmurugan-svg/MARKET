import { Router } from 'express';
import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { CROPS_CATALOG, MARKETS_CATALOG } from '../data/catalog.js';
import { TAMIL_NADU_DISTRICTS, findDistrictByIdentifier } from '../data/districts.js';
import {
  WEB_REFERENCE_BY_MARKET,
  WEB_REFERENCE_REPORT_DATE,
} from '../data/webReferencePrices.js';
import { District } from '../models/District.js';
import { Market } from '../models/Market.js';
import { Crop } from '../models/Crop.js';
import { MarketPrice } from '../models/MarketPrice.js';
import { convertToPricePerKg } from '../utils/units.js';

const router = Router();

const resolveDistrictAndMarkets = async (districtIdParam) => {
  const dbConnected = getDatabaseStatus().status === 'connected';
  const raw = String(districtIdParam || '').trim();

  if (dbConnected) {
    const dist = mongoose.isValidObjectId(raw)
      ? await District.findById(raw).lean()
      : await District.findOne({
          $or: [
            { slug: raw.toLowerCase() },
            { nameEn: new RegExp(`^${raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          ],
        }).lean();

    if (!dist) return { dbConnected, district: null, markets: [] };

    const markets = await Market.find({
      isActive: true,
      $or: [
        { districtId: dist._id },
        { districtEn: new RegExp(`^${dist.nameEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      ],
    })
      .sort({ isDefault: -1, nameEn: 1 })
      .lean();

    return { dbConnected, district: dist, markets };
  }

  const dist = findDistrictByIdentifier(raw);
  if (!dist) return { dbConnected, district: null, markets: [] };

  const markets = MARKETS_CATALOG.filter(
    (m) => findDistrictByIdentifier(m.districtEn)?.slug === dist.slug
  ).map((m) => ({ ...m, _id: m.slug }));

  return { dbConnected, district: { ...dist, _id: dist.slug }, markets };
};

const getDistrictPricesPayload = async (districtIdParam, categoryFilter = '') => {
  const { dbConnected, district, markets } = await resolveDistrictAndMarkets(districtIdParam);
  if (!district) return { notFound: true };

  if (dbConnected) {
    const marketIds = markets.map((m) => m._id);
    const cropFilter = { isActive: true };
    if (categoryFilter) cropFilter.category = categoryFilter;
    const crops = await Crop.find(cropFilter).sort({ category: 1, nameEn: 1 }).lean();

    const priceDocs =
      marketIds.length > 0
        ? await MarketPrice.find({
            marketId: { $in: marketIds },
            cropId: { $in: crops.map((c) => c._id) },
            qualityGrade: 'all',
            verificationStatus: { $in: ['verified', 'manual_verified'] },
          })
            .sort({ priceDate: -1, retrievedAt: -1 })
            .lean()
        : [];

    const marketById = new Map(markets.map((m) => [String(m._id), m]));
    const latestByMarketCrop = new Map();
    for (const p of priceDocs) {
      const k = `${p.marketId}|${p.cropId}`;
      if (!latestByMarketCrop.has(k)) latestByMarketCrop.set(k, p);
    }

    const items = [];
    for (const doc of latestByMarketCrop.values()) {
      const crop = crops.find((c) => String(c._id) === String(doc.cropId));
      const market = marketById.get(String(doc.marketId));
      if (!crop || !market) continue;
      items.push({
        crop,
        market,
        price: {
          ...doc,
          pricePerKg: doc.modalPricePerKg ?? convertToPricePerKg(doc.modalPrice, doc.unit),
        },
      });
    }

    return {
      district,
      markets,
      dataMode: 'database',
      availableCount: items.length,
      message:
        items.length === 0 ? 'No verified market price available for this district.' : '',
      items,
    };
  }

  // Non-DB mode: return ONLY clearly labeled local web reference preview (when enabled), never fake data
  const usePreview = env.enableWebReferencePreview;
  const items = [];
  if (usePreview) {
    for (const market of markets) {
      const refs = WEB_REFERENCE_BY_MARKET[market.slug] || [];
      for (const ref of refs) {
        const crop = CROPS_CATALOG.find((c) => c.slug === ref.slug);
        if (!crop) continue;
        if (categoryFilter && crop.category !== categoryFilter) continue;
        items.push({
          crop: { ...crop, _id: crop.slug },
          market,
          price: {
            ...ref,
            pricePerKg: ref.modalPrice,
          },
        });
      }
    }
  }

  return {
    district,
    markets,
    dataMode: usePreview && items.length > 0 ? 'web_reference_preview' : 'database_not_connected',
    isUnverifiedPreview: Boolean(usePreview && items.length > 0),
    latestReportingDate: usePreview && items.length > 0 ? WEB_REFERENCE_REPORT_DATE : null,
    availableCount: items.length,
    message:
      items.length === 0 ? 'No verified market price available for this district.' : '',
    items,
  };
};

// GET /api/districts?search=...&page=1&limit=50
router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const dbConnected = getDatabaseStatus().status === 'connected';

    let districts = [];
    let marketCountBySlug = new Map();
    let commodityCountBySlug = new Map();

    if (dbConnected) {
      const [dbDistricts, dbMarkets] = await Promise.all([
        District.find({ isActive: true }).sort({ nameEn: 1 }).lean(),
        Market.find({ isActive: true }).lean(),
      ]);

      for (const m of dbMarkets) {
        const matched = findDistrictByIdentifier(m.districtEn);
        if (matched) {
          marketCountBySlug.set(matched.slug, (marketCountBySlug.get(matched.slug) || 0) + 1);
        }
      }

      const distinctCounts = await MarketPrice.aggregate([
        { $match: { qualityGrade: 'all', verificationStatus: { $in: ['verified', 'manual_verified'] } } },
        {
          $lookup: {
            from: 'markets',
            localField: 'marketId',
            foreignField: '_id',
            as: 'market',
          },
        },
        { $unwind: '$market' },
        { $group: { _id: { district: '$market.districtEn', crop: '$cropId' } } },
        { $group: { _id: '$_id.district', count: { $sum: 1 } } },
      ]);

      for (const row of distinctCounts) {
        const matched = findDistrictByIdentifier(row._id);
        if (matched) commodityCountBySlug.set(matched.slug, row.count);
      }

      districts = dbDistricts;
    } else {
      districts = TAMIL_NADU_DISTRICTS.map((d) => ({ ...d, _id: d.slug }));
      for (const m of MARKETS_CATALOG) {
        const matched = findDistrictByIdentifier(m.districtEn);
        if (matched) {
          marketCountBySlug.set(matched.slug, (marketCountBySlug.get(matched.slug) || 0) + 1);
          if (env.enableWebReferencePreview) {
            const refCount = (WEB_REFERENCE_BY_MARKET[m.slug] || []).length;
            const prev = commodityCountBySlug.get(matched.slug) || 0;
            commodityCountBySlug.set(matched.slug, Math.max(prev, refCount));
          }
        }
      }
    }

    if (search) {
      districts = districts.filter(
        (d) =>
          d.nameEn.toLowerCase().includes(search) ||
          d.nameTa.toLowerCase().includes(search) ||
          d.slug.includes(search) ||
          (d.aliases || []).some((a) => a.toLowerCase().includes(search))
      );
    }

    const total = districts.length;
    const paged = districts.slice((page - 1) * limit, page * limit).map((d) => ({
      ...d,
      marketCount: marketCountBySlug.get(d.slug) || 0,
      availableCommodityCount: commodityCountBySlug.get(d.slug) || 0,
    }));

    return res.json({
      success: true,
      dataMode: dbConnected ? 'database' : 'catalog_only',
      total,
      page,
      limit,
      count: paged.length,
      data: paged,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId
router.get('/:districtId', async (req, res, next) => {
  try {
    const { dbConnected, district, markets } = await resolveDistrictAndMarkets(req.params.districtId);
    if (!district) return res.status(404).json({ success: false, message: 'District not found.' });
    return res.json({
      success: true,
      dataMode: dbConnected ? 'database' : 'catalog_only',
      data: { ...district, marketCount: markets.length, markets },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/markets
router.get('/:districtId/markets', async (req, res, next) => {
  try {
    const { dbConnected, district, markets } = await resolveDistrictAndMarkets(req.params.districtId);
    if (!district) return res.status(404).json({ success: false, message: 'District not found.' });
    return res.json({
      success: true,
      dataMode: dbConnected ? 'database' : 'catalog_only',
      district,
      count: markets.length,
      data: markets,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/prices
router.get('/:districtId/prices', async (req, res, next) => {
  try {
    const result = await getDistrictPricesPayload(req.params.districtId, '');
    if (result.notFound) return res.status(404).json({ success: false, message: 'District not found.' });
    return res.json({ success: true, ...result });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/vegetables
router.get('/:districtId/vegetables', async (req, res, next) => {
  try {
    const result = await getDistrictPricesPayload(req.params.districtId, 'vegetable');
    if (result.notFound) return res.status(404).json({ success: false, message: 'District not found.' });
    return res.json({ success: true, category: 'vegetable', ...result });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/fruits
router.get('/:districtId/fruits', async (req, res, next) => {
  try {
    const result = await getDistrictPricesPayload(req.params.districtId, 'fruit');
    if (result.notFound) return res.status(404).json({ success: false, message: 'District not found.' });
    return res.json({ success: true, category: 'fruit', ...result });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/history?commodity=tomato&days=30
router.get('/:districtId/history', async (req, res, next) => {
  try {
    const { dbConnected, district, markets } = await resolveDistrictAndMarkets(req.params.districtId);
    if (!district) return res.status(404).json({ success: false, message: 'District not found.' });
    if (!dbConnected || markets.length === 0) {
      return res.json({
        success: true,
        dataMode: dbConnected ? 'database' : 'database_not_connected',
        district,
        records: [],
        message: 'No verified historical market price available for this district.',
      });
    }

    const commoditySlug = String(req.query.commodity || '').trim().toLowerCase();
    const filter = {
      marketId: { $in: markets.map((m) => m._id) },
      qualityGrade: 'all',
      verificationStatus: { $in: ['verified', 'manual_verified'] },
    };
    if (commoditySlug) {
      const crop = await Crop.findOne({ slug: commoditySlug }).lean();
      if (crop) filter.cropId = crop._id;
    }

    const records = await MarketPrice.find(filter)
      .populate('cropId', 'slug nameEn nameTa')
      .populate('marketId', 'slug nameEn nameTa')
      .sort({ priceDate: -1 })
      .limit(200)
      .lean();

    return res.json({
      success: true,
      dataMode: 'database',
      district,
      count: records.length,
      records,
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/districts/:districtId/compare?commodity=tomato
router.get('/:districtId/compare', async (req, res, next) => {
  try {
    const { district } = await resolveDistrictAndMarkets(req.params.districtId);
    if (!district) return res.status(404).json({ success: false, message: 'District not found.' });
    const qs = new URLSearchParams({
      commodity: String(req.query.commodity || 'tomato'),
      district: district.nameEn,
    }).toString();
    return res.redirect(307, `/api/prices/compare?${qs}`);
  } catch (err) {
    return next(err);
  }
});

export default router;

