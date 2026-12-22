import axios from 'axios';
import {
  STATIC_CROPS,
  STATIC_MARKETS,
  STATIC_DISTRICTS,
  STATIC_SOURCES,
} from '../data/staticCatalog.js';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL,
  timeout: 8000,
});

// Clear stale/expired admin sessions cleanly on 401 responses
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('vc_admin_token');
      window.dispatchEvent(new Event('vc:session-expired'));
    }
    return Promise.reject(error);
  }
);

const getAuthHeader = () => {
  const token = localStorage.getItem('vc_admin_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// Decide whether a failure means "no backend server reachable" (e.g. standalone Vercel)
const isBackendUnavailable = (err) => {
  const status = err?.response?.status;
  return !status || status === 404 || status === 502 || status === 503 || status === 504;
};

const getTodayIso = () => new Date().toISOString().slice(0, 10);

const findDistrict = (id) => {
  const key = String(id || '').trim().toLowerCase();
  return (
    STATIC_DISTRICTS.find(
      (d) =>
        d.slug === key ||
        d.nameEn.toLowerCase() === key ||
        d.nameTa.toLowerCase() === key ||
        (d.aliases || []).some((a) => a.toLowerCase() === key)
    ) || null
  );
};

// Static fallback builders (ZERO fake prices — honest "Data currently unavailable" only)
const fallbackMarkets = (params = {}) => {
  let data = STATIC_MARKETS.map((m) => ({ ...m, _id: m.slug }));
  if (params.district) {
    data = data.filter((m) => m.districtEn.toLowerCase() === String(params.district).toLowerCase());
  }
  const districts = [...new Set(STATIC_MARKETS.map((m) => m.districtEn))].sort();
  return { success: true, dataMode: 'static_catalog_only', count: data.length, districts, data };
};

const fallbackCrops = (params = {}) => {
  let data = STATIC_CROPS.map((c) => ({ ...c, _id: c.slug, isActive: true }));
  const cat = String(params.category || '').toLowerCase();
  if (cat === 'vegetable' || cat === 'vegetables') data = data.filter((c) => c.category === 'vegetable');
  if (cat === 'fruit' || cat === 'fruits') data = data.filter((c) => c.category === 'fruit');
  if (params.search) {
    const q = String(params.search).trim().toLowerCase();
    data = data.filter(
      (c) => c.nameEn.toLowerCase().includes(q) || c.nameTa.toLowerCase().includes(q) || c.slug.includes(q)
    );
  }
  return { success: true, dataMode: 'static_catalog_only', total: data.length, count: data.length, data };
};

const fallbackSummary = (marketSlug, category = '') => {
  const market = STATIC_MARKETS.find((m) => m.slug === marketSlug) || STATIC_MARKETS[0];
  let crops = STATIC_CROPS;
  if (category) crops = crops.filter((c) => c.category === category);
  return {
    success: true,
    dataMode: 'backend_not_connected',
    isUnverifiedPreview: false,
    today: getTodayIso(),
    market: { ...market, _id: market.slug },
    lastRetrievedAt: null,
    latestReportingDate: null,
    isDelayed: false,
    availableCount: 0,
    totalCrops: crops.length,
    total: crops.length,
    items: crops.map((crop) => ({
      crop: { ...crop, _id: crop.slug },
      available: false,
      latest: null,
      previous: null,
      movement: { direction: 'unavailable', diff: null, diffPerKg: null, percentChange: null },
    })),
    highlights: { increases: [], decreases: [] },
  };
};

const fallbackDistricts = (params = {}) => {
  let list = STATIC_DISTRICTS.map((d) => ({
    ...d,
    _id: d.slug,
    marketCount: STATIC_MARKETS.filter((m) => findDistrict(m.districtEn)?.slug === d.slug).length,
    availableCommodityCount: 0,
  }));
  if (params.search) {
    const q = String(params.search).trim().toLowerCase();
    list = list.filter(
      (d) =>
        d.nameEn.toLowerCase().includes(q) ||
        d.nameTa.toLowerCase().includes(q) ||
        d.slug.includes(q) ||
        (d.aliases || []).some((a) => a.toLowerCase().includes(q))
    );
  }
  return { success: true, dataMode: 'static_catalog_only', total: list.length, count: list.length, data: list };
};

const fallbackDistrictPrices = (districtId) => {
  const dist = findDistrict(districtId);
  if (!dist) return { success: false, district: null, markets: [], items: [] };
  const markets = STATIC_MARKETS.filter((m) => findDistrict(m.districtEn)?.slug === dist.slug).map((m) => ({
    ...m,
    _id: m.slug,
  }));
  return {
    success: true,
    dataMode: 'backend_not_connected',
    district: { ...dist, _id: dist.slug },
    markets,
    availableCount: 0,
    message: 'No verified market price available for this district.',
    items: [],
  };
};

// Public APIs (always try real backend first; gracefully fall back to public catalog metadata ONLY)
export const fetchHealthStatus = async () => (await apiClient.get('/health')).data;

export const fetchMarkets = async (params = {}) => {
  try {
    return (await apiClient.get('/markets', { params })).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackMarkets(params);
    throw err;
  }
};

export const fetchDistricts = async (params = {}) => {
  try {
    return (await apiClient.get('/districts', { params })).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackDistricts(params);
    throw err;
  }
};

export const fetchDistrictPrices = async (districtId) => {
  try {
    return (await apiClient.get(`/districts/${districtId}/prices`)).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackDistrictPrices(districtId);
    throw err;
  }
};

export const fetchDistrictVegetables = async (districtId) => {
  try {
    return (await apiClient.get(`/districts/${districtId}/vegetables`)).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackDistrictPrices(districtId);
    throw err;
  }
};

export const fetchDistrictFruits = async (districtId) => {
  try {
    return (await apiClient.get(`/districts/${districtId}/fruits`)).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackDistrictPrices(districtId);
    throw err;
  }
};

export const fetchCrops = async (params = {}) => {
  try {
    return (await apiClient.get('/crops', { params })).data;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackCrops(params);
    throw err;
  }
};

export const fetchPriceSummary = async (marketSlug) => {
  try {
    const res = (await apiClient.get('/prices/summary', { params: { market: marketSlug } })).data;
    if (!res || !Array.isArray(res.items)) return fallbackSummary(marketSlug);
    return res;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackSummary(marketSlug);
    throw err;
  }
};

export const fetchVegetablesPrices = async (params = {}) => {
  try {
    const res = (await apiClient.get('/prices/vegetables', { params })).data;
    if (!res || !Array.isArray(res.items)) return fallbackSummary(params.market, 'vegetable');
    return res;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackSummary(params.market, 'vegetable');
    throw err;
  }
};

export const fetchFruitsPrices = async (params = {}) => {
  try {
    const res = (await apiClient.get('/prices/fruits', { params })).data;
    if (!res || !Array.isArray(res.items)) return fallbackSummary(params.market, 'fruit');
    return res;
  } catch (err) {
    if (isBackendUnavailable(err)) return fallbackSummary(params.market, 'fruit');
    throw err;
  }
};

export const fetchPriceHistory = async (params = {}) => {
  try {
    return (await apiClient.get('/prices/history', { params })).data;
  } catch (err) {
    if (isBackendUnavailable(err)) {
      return { success: true, dataMode: 'backend_not_connected', records: [] };
    }
    throw err;
  }
};

export const fetchCropPriceDetail = async (cropSlug, marketSlug) => {
  try {
    const res = (await apiClient.get(`/prices/crop/${cropSlug}`, { params: { market: marketSlug } })).data;
    if (!res?.crop) throw new Error('Invalid crop response');
    return res;
  } catch (err) {
    if (isBackendUnavailable(err)) {
      const crop = STATIC_CROPS.find((c) => c.slug === cropSlug);
      const market = STATIC_MARKETS.find((m) => m.slug === marketSlug) || STATIC_MARKETS[0];
      return {
        success: true,
        dataMode: 'backend_not_connected',
        today: getTodayIso(),
        crop: crop ? { ...crop, _id: crop.slug } : null,
        market: { ...market, _id: market.slug },
        available: false,
        latest: null,
        previous: null,
        movement: { direction: 'unavailable', diff: null, diffPerKg: null, percentChange: null },
        isDelayed: false,
        qualityGrades: {
          available: false,
          message: 'Quality-wise price information is not available from this source.',
          grades: [],
        },
        history7Days: [],
        history30Days: [],
      };
    }
    throw err;
  }
};

export const fetchMarketComparison = async (cropSlug, params = {}) => {
  try {
    return (await apiClient.get('/prices/compare', { params: { commodity: cropSlug, ...params } })).data;
  } catch (err) {
    if (isBackendUnavailable(err)) {
      const crop = STATIC_CROPS.find((c) => c.slug === cropSlug) || STATIC_CROPS[0];
      let markets = STATIC_MARKETS;
      if (params.district) {
        markets = markets.filter((m) => m.districtEn.toLowerCase() === String(params.district).toLowerCase());
      }
      return {
        success: true,
        dataMode: 'backend_not_connected',
        crop: { ...crop, _id: crop.slug },
        comparisonUnit: crop.defaultUnit,
        markets: markets.map((m) => ({
          market: { ...m, _id: m.slug },
          available: false,
          latest: null,
          comparable: false,
        })),
        bestMarket: null,
      };
    }
    throw err;
  }
};

export const fetchSourcesStatus = async () => {
  try {
    return (await apiClient.get('/sources/status')).data;
  } catch (err) {
    if (isBackendUnavailable(err)) {
      return {
        success: true,
        sources: STATIC_SOURCES.map((s) => ({
          code: s.code,
          sourceName: s.name,
          sourceType: s.providerType,
          connectionStatus: 'not_configured',
          notes: s.notes,
        })),
      };
    }
    throw err;
  }
};

// Admin Auth APIs
export const adminLogin = async (payload) => (await apiClient.post('/auth/login', payload)).data;
export const adminSetupFirst = async (payload) =>
  (await apiClient.post('/auth/setup-first-admin', payload)).data;
export const adminGetMe = async () =>
  (await apiClient.get('/auth/me', { headers: getAuthHeader() })).data;

// Protected Admin APIs
export const adminGetOverview = async () =>
  (await apiClient.get('/admin/overview', { headers: getAuthHeader() })).data;
export const adminTriggerSync = async () =>
  (await apiClient.post('/admin/sync', {}, { headers: getAuthHeader() })).data;
export const adminGetLogs = async () =>
  (await apiClient.get('/admin/logs', { headers: getAuthHeader() })).data;
export const adminGetRecentPrices = async () =>
  (await apiClient.get('/admin/prices/recent', { headers: getAuthHeader() })).data;
export const adminCreateManualPrice = async (payload) =>
  (await apiClient.post('/admin/prices/manual', payload, { headers: getAuthHeader() })).data;
export const adminCorrectPrice = async (id, payload) =>
  (await apiClient.patch(`/admin/prices/${id}`, payload, { headers: getAuthHeader() })).data;
export const adminCreateCrop = async (payload) =>
  (await apiClient.post('/admin/crops', payload, { headers: getAuthHeader() })).data;
export const adminCreateMarket = async (payload) =>
  (await apiClient.post('/admin/markets', payload, { headers: getAuthHeader() })).data;
export const adminUpdateSource = async (code, payload) =>
  (await apiClient.patch(`/admin/sources/${code}`, payload, { headers: getAuthHeader() })).data;
export const adminImportPrices = async (records) =>
  (await apiClient.post('/admin/prices/import', { records }, { headers: getAuthHeader() })).data;
