import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAdminAuth, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Crop } from '../models/Crop.js';
import { Market } from '../models/Market.js';
import { MarketPrice } from '../models/MarketPrice.js';
import { PriceSource } from '../models/PriceSource.js';
import { UpdateLog } from '../models/UpdateLog.js';
import { AuditLog } from '../models/AuditLog.js';
import { runOfficialPriceSync } from '../services/priceSyncService.js';
import { getSchedulerStatus } from '../jobs/priceScheduler.js';
import { normalizePriceFields } from '../utils/units.js';

const router = Router();

// Every admin route requires a valid JWT token
router.use(requireAdminAuth);

const cropSchema = z.object({
  slug: z.string().min(2).max(60).regex(/^[a-z0-9-]+$/),
  nameEn: z.string().min(2).max(80),
  nameTa: z.string().min(1).max(80),
  category: z.enum(['vegetable', 'fruit', 'agricultural']),
  defaultUnit: z.enum(['kg', 'quintal', 'tonne']),
  imageUrl: z.string().min(1).max(300),
  agmarknetNames: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

const marketSchema = z.object({
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  nameEn: z.string().min(2).max(120),
  nameTa: z.string().min(1).max(120),
  districtEn: z.string().min(2).max(80),
  districtTa: z.string().min(1).max(80),
  state: z.string().min(2).max(80).default('Tamil Nadu'),
  marketType: z.enum(['wholesale', 'uzhavarsandhai', 'regulated', 'apmc']).default('wholesale'),
  agmarknetMarketNames: z.array(z.string()).optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const manualPriceSchema = z.object({
  cropId: z.string().min(1),
  marketId: z.string().min(1),
  priceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minPrice: z.number().positive(),
  maxPrice: z.number().positive(),
  modalPrice: z.number().positive(),
  unit: z.enum(['kg', 'quintal', 'tonne']),
  qualityGrade: z.enum(['all', 'A', 'B', 'C']).default('all'),
  gradeVerified: z.boolean().default(false),
  auditNote: z.string().min(3).max(300),
});

const correctPriceSchema = z.object({
  minPrice: z.number().positive(),
  maxPrice: z.number().positive(),
  modalPrice: z.number().positive(),
  auditNote: z.string().min(5).max(300),
});

const sourceUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  resourceId: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
});

router.get('/overview', async (_req, res, next) => {
  try {
    const [
      cropCount,
      marketCount,
      priceCount,
      manualCount,
      sources,
      recentLogs,
      failedCount,
      latestPrice,
    ] = await Promise.all([
      Crop.countDocuments({ isActive: true }),
      Market.countDocuments({ isActive: true }),
      MarketPrice.countDocuments(),
      MarketPrice.countDocuments({ isManuallyEntered: true }),
      PriceSource.find().sort({ code: 1 }).lean(),
      UpdateLog.find().sort({ createdAt: -1 }).limit(15).lean(),
      UpdateLog.countDocuments({ status: 'failed' }),
      MarketPrice.findOne().sort({ priceDate: -1, retrievedAt: -1 }).lean(),
    ]);

    return res.json({
      success: true,
      stats: {
        cropCount,
        marketCount,
        priceCount,
        manualCount,
        officialCount: priceCount - manualCount,
        failedUpdateJobs: failedCount,
        latestReportingDate: latestPrice?.priceDate || null,
        lastRetrievedAt: latestPrice?.retrievedAt || null,
      },
      scheduler: getSchedulerStatus(),
      sources,
      recentLogs,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/sync', requireRole('admin'), async (req, res, next) => {
  try {
    const io = req.app.get('io');
    const result = await runOfficialPriceSync({
      triggerType: 'manual_admin',
      triggeredBy: req.admin._id,
      io,
    });

    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'sync_trigger',
      entityType: 'PriceSource',
      entityId: 'data_gov_in_agmarknet',
      note: `Manual sync triggered (${result.status})`,
    });

    return res.json({ success: true, result });
  } catch (err) {
    return next(err);
  }
});

router.get('/logs', async (_req, res, next) => {
  try {
    const [updateLogs, auditLogs] = await Promise.all([
      UpdateLog.find().sort({ createdAt: -1 }).limit(50).lean(),
      AuditLog.find().sort({ createdAt: -1 }).limit(50).lean(),
    ]);
    return res.json({ success: true, updateLogs, auditLogs });
  } catch (err) {
    return next(err);
  }
});

router.get('/prices/recent', async (_req, res, next) => {
  try {
    const records = await MarketPrice.find()
      .populate('cropId', 'nameEn nameTa slug')
      .populate('marketId', 'nameEn nameTa slug')
      .sort({ priceDate: -1, retrievedAt: -1 })
      .limit(50)
      .lean();
    return res.json({ success: true, data: records });
  } catch (err) {
    return next(err);
  }
});

router.post('/prices/manual', validateBody(manualPriceSchema), async (req, res, next) => {
  try {
    const data = req.validatedBody;
    if (data.minPrice > data.maxPrice || data.modalPrice < data.minPrice || data.modalPrice > data.maxPrice) {
      return res.status(400).json({
        success: false,
        message: 'Prices must satisfy: Minimum ≤ Modal ≤ Maximum.',
      });
    }

    const perKg = normalizePriceFields({
      minPrice: data.minPrice,
      maxPrice: data.maxPrice,
      modalPrice: data.modalPrice,
      unit: data.unit,
    });

    const record = await MarketPrice.create({
      ...data,
      ...perKg,
      gradeVerified: data.qualityGrade !== 'all' ? Boolean(data.gradeVerified) : false,
      sourceCode: 'manual_admin',
      sourceName: 'Verified Admin Entry (Manual)',
      sourceType: 'manual_verified',
      verificationStatus: 'manual_verified',
      isManuallyEntered: true,
      verifiedByAdmin: req.admin._id,
      retrievedAt: new Date(),
    });

    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'manual_price_create',
      entityType: 'MarketPrice',
      entityId: String(record._id),
      note: data.auditNote,
      afterSnapshot: data,
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('prices:updated', {
        sourceCode: 'manual_admin',
        recordsSaved: 1,
        updatedAt: new Date().toISOString(),
      });
    }

    return res.status(201).json({ success: true, data: record });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A manual price record already exists for this crop, market, date, unit, and grade.',
      });
    }
    return next(err);
  }
});

router.patch('/prices/:id', requireRole('admin'), validateBody(correctPriceSchema), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid price record identifier.' });
    }
    const { minPrice, maxPrice, modalPrice, auditNote } = req.validatedBody;
    if (minPrice > maxPrice || modalPrice < minPrice || modalPrice > maxPrice) {
      return res.status(400).json({
        success: false,
        message: 'Prices must satisfy: Minimum ≤ Modal ≤ Maximum.',
      });
    }

    const existing = await MarketPrice.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Price record not found.' });
    }

    const beforeSnapshot = {
      minPrice: existing.minPrice,
      maxPrice: existing.maxPrice,
      modalPrice: existing.modalPrice,
      auditNote: existing.auditNote,
    };

    existing.minPrice = minPrice;
    existing.maxPrice = maxPrice;
    existing.modalPrice = modalPrice;
    Object.assign(
      existing,
      normalizePriceFields({ minPrice, maxPrice, modalPrice, unit: existing.unit })
    );
    existing.auditNote = auditNote;
    existing.verifiedByAdmin = req.admin._id;
    await existing.save();

    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'price_correct',
      entityType: 'MarketPrice',
      entityId: String(existing._id),
      note: auditNote,
      beforeSnapshot,
      afterSnapshot: { minPrice, maxPrice, modalPrice, auditNote },
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('prices:updated', {
        sourceCode: existing.sourceCode,
        recordsSaved: 1,
        updatedAt: new Date().toISOString(),
      });
    }

    return res.json({ success: true, data: existing });
  } catch (err) {
    return next(err);
  }
});

router.post('/crops', requireRole('admin'), validateBody(cropSchema), async (req, res, next) => {
  try {
    const crop = await Crop.create(req.validatedBody);
    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'crop_create',
      entityType: 'Crop',
      entityId: String(crop._id),
      note: `Added crop ${crop.nameEn}`,
      afterSnapshot: req.validatedBody,
    });
    return res.status(201).json({ success: true, data: crop });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Crop slug already exists.' });
    }
    return next(err);
  }
});

const cropUpdateSchema = z
  .object({
    nameEn: z.string().trim().min(2).max(80).optional(),
    nameTa: z.string().trim().min(1).max(80).optional(),
    category: z.enum(['vegetable', 'fruit', 'agricultural']).optional(),
    defaultUnit: z.enum(['kg', 'quintal', 'tonne']).optional(),
    imageUrl: z.string().trim().min(1).max(300).optional(),
    agmarknetNames: z.array(z.string().trim().max(80)).max(20).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

router.patch('/crops/:id', requireRole('admin'), validateBody(cropUpdateSchema), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid crop identifier.' });
    }
    const updates = req.validatedBody;
    const crop = await Crop.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!crop) return res.status(404).json({ success: false, message: 'Crop not found.' });
    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'crop_update',
      entityType: 'Crop',
      entityId: String(crop._id),
      note: `Updated crop ${crop.nameEn}`,
      afterSnapshot: updates,
    });
    return res.json({ success: true, data: crop });
  } catch (err) {
    return next(err);
  }
});

router.post('/markets', requireRole('admin'), validateBody(marketSchema), async (req, res, next) => {
  try {
    const market = await Market.create(req.validatedBody);
    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'market_create',
      entityType: 'Market',
      entityId: String(market._id),
      note: `Added market ${market.nameEn}`,
      afterSnapshot: req.validatedBody,
    });
    return res.status(201).json({ success: true, data: market });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Market slug already exists.' });
    }
    return next(err);
  }
});

router.patch('/sources/:code', requireRole('admin'), validateBody(sourceUpdateSchema), async (req, res, next) => {
  try {
    const source = await PriceSource.findOneAndUpdate(
      { code: req.params.code },
      req.validatedBody,
      { new: true }
    );
    if (!source) return res.status(404).json({ success: false, message: 'Source not found.' });

    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'source_update',
      entityType: 'PriceSource',
      entityId: source.code,
      note: `Updated source ${source.code}`,
      afterSnapshot: req.validatedBody,
    });

    return res.json({ success: true, data: source });
  } catch (err) {
    return next(err);
  }
});

// Alias: POST /api/admin/commodities -> same validated crop creation logic
router.post('/commodities', requireRole('admin'), validateBody(cropSchema), async (req, res, next) => {
  try {
    const crop = await Crop.create(req.validatedBody);
    await AuditLog.create({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: 'crop_create',
      entityType: 'Crop',
      entityId: String(crop._id),
      note: `Added commodity ${crop.nameEn}`,
      afterSnapshot: req.validatedBody,
    });
    return res.status(201).json({ success: true, data: crop });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ success: false, message: 'Commodity slug already exists.' });
    }
    return next(err);
  }
});

const importRecordSchema = z.object({
  cropSlug: z.string().min(1),
  marketSlug: z.string().min(1),
  priceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  minPrice: z.number().positive(),
  maxPrice: z.number().positive(),
  modalPrice: z.number().positive(),
  unit: z.enum(['kg', 'quintal', 'tonne']),
  sourceName: z.string().min(2).max(120),
  sourceRecordId: z.string().max(150).optional(),
  markApproved: z.boolean().optional(),
  auditNote: z.string().min(3).max(300).optional(),
});

const bulkImportSchema = z.object({
  records: z.array(importRecordSchema).min(1).max(200),
});

/**
 * POST /api/admin/prices/import
 * Validated bulk import. Records are saved as 'pending_review' unless explicitly
 * marked approved by an admin with an audit note. Rejects invalid/negative/duplicate records.
 */
router.post('/prices/import', requireRole('admin'), validateBody(bulkImportSchema), async (req, res, next) => {
  try {
    const { records } = req.validatedBody;
    let saved = 0;
    let skippedDuplicate = 0;
    const rejected = [];

    for (let i = 0; i < records.length; i += 1) {
      const row = records[i];
      if (row.minPrice > row.maxPrice || row.modalPrice < row.minPrice || row.modalPrice > row.maxPrice) {
        rejected.push({ row: i + 1, reason: 'Prices must satisfy: minPrice <= modalPrice <= maxPrice' });
        continue;
      }
      const crop = await Crop.findOne({ slug: row.cropSlug.toLowerCase() }).lean();
      const market = await Market.findOne({ slug: row.marketSlug.toLowerCase() }).lean();
      if (!crop || !market) {
        rejected.push({ row: i + 1, reason: `Unknown cropSlug (${row.cropSlug}) or marketSlug (${row.marketSlug})` });
        continue;
      }

      const sourceCode = 'manual_admin_import';
      const exists = await MarketPrice.exists({
        cropId: crop._id,
        marketId: market._id,
        priceDate: row.priceDate,
        unit: row.unit,
        qualityGrade: 'all',
        sourceCode,
      });
      if (exists) {
        skippedDuplicate += 1;
        continue;
      }

      const isApproved = Boolean(row.markApproved && row.auditNote);
      const perKg = normalizePriceFields({
        minPrice: row.minPrice,
        maxPrice: row.maxPrice,
        modalPrice: row.modalPrice,
        unit: row.unit,
      });

      await MarketPrice.create({
        cropId: crop._id,
        marketId: market._id,
        priceDate: row.priceDate,
        minPrice: row.minPrice,
        maxPrice: row.maxPrice,
        modalPrice: row.modalPrice,
        unit: row.unit,
        ...perKg,
        qualityGrade: 'all',
        gradeVerified: false,
        sourceCode,
        sourceName: row.sourceName,
        sourceType: isApproved ? 'manual_verified' : 'pending_review',
        verificationStatus: isApproved ? 'manual_verified' : 'pending_review',
        sourceRecordRef: row.sourceRecordId || '',
        isManuallyEntered: true,
        verifiedByAdmin: isApproved ? req.admin._id : null,
        auditNote: row.auditNote || 'Bulk imported — awaiting admin review',
        retrievedAt: new Date(),
      });
      saved += 1;
    }

    await UpdateLog.create({
      sourceCode: 'manual_admin_import',
      triggerType: 'manual_admin',
      status: rejected.length > 0 && saved === 0 ? 'failed' : rejected.length > 0 ? 'partial' : 'success',
      recordsFetched: records.length,
      recordsSaved: saved,
      recordsSkippedDuplicate: skippedDuplicate,
      recordsRejectedInvalid: rejected.length,
      message: `Bulk import: saved ${saved}, duplicates ${skippedDuplicate}, rejected ${rejected.length}.`,
      triggeredBy: req.admin._id,
    });

    return res.json({
      success: true,
      summary: { total: records.length, saved, skippedDuplicate, rejectedCount: rejected.length },
      rejected,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;

