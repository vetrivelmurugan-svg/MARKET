import { Router } from 'express';
import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/database.js';
import { MARKETS_CATALOG } from '../data/catalog.js';
import { Market } from '../models/Market.js';
import { escapeRegex } from '../utils/sanitize.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const district = String(req.query.district || '').trim().toLowerCase();
    const state = String(req.query.state || '').trim().toLowerCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    if (getDatabaseStatus().status === 'connected') {
      const filter = { isActive: true };
      if (district) filter.districtEn = new RegExp(`^${escapeRegex(district)}$`, 'i');
      if (state) filter.state = new RegExp(`^${escapeRegex(state)}$`, 'i');
      if (search) {
        const safe = escapeRegex(search);
        filter.$or = [
          { nameEn: new RegExp(safe, 'i') },
          { nameTa: new RegExp(safe, 'i') },
          { districtEn: new RegExp(safe, 'i') },
          { districtTa: new RegExp(safe, 'i') },
        ];
      }
      const markets = await Market.find(filter)
        .sort({ isDefault: -1, districtEn: 1, nameEn: 1 })
        .lean();
      const districts = [...new Set(markets.map((m) => m.districtEn))].sort();
      return res.json({
        success: true,
        dataMode: 'database',
        count: markets.length,
        districts,
        data: markets,
      });
    }

    let markets = MARKETS_CATALOG.map((m) => ({ ...m, _id: m.slug }));
    if (district) markets = markets.filter((m) => m.districtEn.toLowerCase() === district);
    if (state) markets = markets.filter((m) => m.state.toLowerCase() === state);
    if (search) {
      markets = markets.filter(
        (m) =>
          m.nameEn.toLowerCase().includes(search) ||
          m.nameTa.toLowerCase().includes(search) ||
          m.districtEn.toLowerCase().includes(search) ||
          m.districtTa.toLowerCase().includes(search)
      );
    }
    const districts = [...new Set(MARKETS_CATALOG.map((m) => m.districtEn))].sort();

    return res.json({
      success: true,
      dataMode: 'catalog_only',
      count: markets.length,
      districts,
      data: markets,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/prices', (req, res) => {
  const qs = new URLSearchParams({ market: req.params.id, ...(req.query || {}) }).toString();
  return res.redirect(307, `/api/prices/summary?${qs}`);
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id || '').trim();
    if (getDatabaseStatus().status === 'connected') {
      const market = mongoose.isValidObjectId(id)
        ? await Market.findById(id).lean()
        : await Market.findOne({ slug: id.toLowerCase() }).lean();
      if (!market) {
        return res.status(404).json({ success: false, message: 'Market not found.' });
      }
      return res.json({ success: true, dataMode: 'database', data: market });
    }

    const market = MARKETS_CATALOG.find((m) => m.slug === id.toLowerCase());
    if (!market) {
      return res.status(404).json({ success: false, message: 'Market not found.' });
    }
    return res.json({
      success: true,
      dataMode: 'catalog_only',
      data: { ...market, _id: market.slug },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
