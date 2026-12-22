import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL,
  timeout: 12000,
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

// Public APIs
export const fetchHealthStatus = async () => (await apiClient.get('/health')).data;
export const fetchMarkets = async (params = {}) =>
  (await apiClient.get('/markets', { params })).data;
export const fetchDistricts = async (params = {}) =>
  (await apiClient.get('/districts', { params })).data;
export const fetchDistrictPrices = async (districtId) =>
  (await apiClient.get(`/districts/${districtId}/prices`)).data;
export const fetchDistrictVegetables = async (districtId) =>
  (await apiClient.get(`/districts/${districtId}/vegetables`)).data;
export const fetchDistrictFruits = async (districtId) =>
  (await apiClient.get(`/districts/${districtId}/fruits`)).data;
export const fetchCrops = async (params = {}) => (await apiClient.get('/crops', { params })).data;
export const fetchPriceSummary = async (marketSlug) =>
  (await apiClient.get('/prices/summary', { params: { market: marketSlug } })).data;
export const fetchVegetablesPrices = async (params = {}) =>
  (await apiClient.get('/prices/vegetables', { params })).data;
export const fetchFruitsPrices = async (params = {}) =>
  (await apiClient.get('/prices/fruits', { params })).data;
export const fetchPriceHistory = async (params = {}) =>
  (await apiClient.get('/prices/history', { params })).data;
export const fetchCropPriceDetail = async (cropSlug, marketSlug) =>
  (await apiClient.get(`/prices/crop/${cropSlug}`, { params: { market: marketSlug } })).data;
export const fetchMarketComparison = async (cropSlug, params = {}) =>
  (await apiClient.get('/prices/compare', { params: { commodity: cropSlug, ...params } })).data;
export const fetchSourcesStatus = async () =>
  (await apiClient.get('/sources/status')).data;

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
