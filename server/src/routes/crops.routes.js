import { Router } from 'express';
import { getDatabaseStatus } from '../config/database.js';
import { CROPS_CATALOG } from '../data/catalog.js';
import { Crop } from '../models/Crop.js';
import { escapeRegex } from '../utils/sanitize.js';

const router = Router();

const normalizeCategory = (raw) => {
  const c = String(raw || '').trim().toLowerCase();
  if (c === 'vegetable' || c === 'vegetables') return 'vegetable';
  if (c === 'fruit' || c === 'fruits') return 'fruit';
  if (c === 'agricultural' || c === 'grains' || c === 'others') return 'agricultural';
  return '';
};

router.get('/', async (req, res, next) => {
  try {
    const category = normalizeCategory(req.query.category);
    const search = String(req.query.search || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    const skip = (page - 1) * limit;

    if (getDatabaseStatus().status === 'connected') {
      const filter = { isActive: true };
      if (category) filter.category = category;
      if (search) {
        const safe = escapeRegex(search);
        filter.$or = [
          { nameEn: new RegExp(safe, 'i') },
          { nameTa: new RegExp(safe, 'i') },
          { slug: new RegExp(safe, 'i') },
        ];
      }
      const [crops, total] = await Promise.all([
        Crop.find(filter).sort({ category: 1, nameEn: 1 }).skip(skip).limit(limit).lean(),
        Crop.countDocuments(filter),
      ]);
      return res.json({
        success: true,
        dataMode: 'database',
        page,
        limit,
        total,
        count: crops.length,
        data: crops,
      });
    }

    // Graceful catalog-only mode when MongoDB is not configured yet (ZERO fake prices)
    let crops = CROPS_CATALOG.map((c) => ({ ...c, _id: c.slug, isActive: true }));
    if (category) crops = crops.filter((c) => c.category === category);
    if (search) {
      crops = crops.filter(
        (c) =>
          c.nameEn.toLowerCase().includes(search) ||
          c.nameTa.toLowerCase().includes(search) ||
          c.slug.toLowerCase().includes(search)
      );
    }
    const total = crops.length;
    const paged = crops.slice(skip, skip + limit);

    return res.json({
      success: true,
      dataMode: 'catalog_only',
      page,
      limit,
      total,
      count: paged.length,
      data: paged,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (getDatabaseStatus().status === 'connected') {
      const crop = await Crop.findOne({ slug, isActive: true }).lean();
      if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });
      return res.json({ success: true, dataMode: 'database', data: crop });
    }

    const crop = CROPS_CATALOG.find((c) => c.slug === slug);
    if (!crop) return res.status(404).json({ success: false, message: 'Commodity not found.' });
    return res.json({
      success: true,
      dataMode: 'catalog_only',
      data: { ...crop, _id: crop.slug, isActive: true },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
