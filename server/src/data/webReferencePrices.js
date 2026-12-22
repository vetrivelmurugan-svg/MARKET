/**
 * STRICTLY FOR LOCAL DEVELOPMENT PREVIEW ONLY.
 * Loaded ONLY when:
 *   1. MongoDB is NOT connected
 *   2. NODE_ENV !== 'production'
 *   3. ENABLE_WEB_REFERENCE_PREVIEW=true in server/.env
 *
 * All values below come from third-party public web trackers retrieved on 2026-12-22
 * (todaypricerates.com, livechennai.com, vegetablemarketprice.com, khetisetu.com, mandiagent.com).
 * They are NOT official AGMARKNET / data.gov.in verified auction prices and are always
 * explicitly flagged as 'web_reference_unverified' in both the API and UI.
 *
 * Commodities not present in these public search results remain unavailable ("Data currently unavailable").
 */

const REPORT_DATE = '2026-12-22';

const refEntry = (slug, min, max, modal, sourceName) => ({
  slug,
  minPrice: min,
  maxPrice: max,
  modalPrice: modal,
  unit: 'kg',
  priceDate: REPORT_DATE,
  sourceCode: 'web_reference_unverified',
  sourceName,
  sourceType: 'web_reference_unverified',
  verificationStatus: 'web_reference_unverified',
  isUnverifiedReference: true,
  isManuallyEntered: false,
  gradeVerified: false,
  qualityGrade: 'all',
  retrievedAt: new Date('2026-12-22T13:38:00.000Z').toISOString(),
  auditNote: 'Unverified public web tracker range for local UI preview only.',
});

const MADURAI_REFS = [
  refEntry('tomato', 31, 35, 33, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('onion', 50, 55, 53, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('potato', 28, 30, 29, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('carrot', 34, 36, 35, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('brinjal', 32, 43, 38, 'khetisetu.com / mandiagent.com (Unverified Web Ref)'),
  refEntry('green-chilli', 60, 65, 63, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('beans', 55, 67, 61, 'todaypricerates.com (Unverified Web Ref)'),
  refEntry('beetroot', 35, 38, 37, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('bitter-gourd', 42, 43, 43, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('bottle-gourd', 29, 31, 30, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('cabbage', 31, 32, 32, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('cauliflower', 34, 37, 36, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('lemon', 40, 60, 50, 'Public web range (Unverified Web Ref)'),
];

const CHENNAI_REFS = [
  refEntry('tomato', 20, 36, 28, 'livechennai.com (Unverified Web Ref)'),
  refEntry('onion', 58, 69, 64, 'livechennai.com (Unverified Web Ref)'),
  refEntry('potato', 32, 38, 35, 'livechennai.com (Unverified Web Ref)'),
  refEntry('carrot', 42, 49, 46, 'livechennai.com (Unverified Web Ref)'),
  refEntry('beans', 20, 40, 30, 'livechennai.com (Unverified Web Ref)'),
  refEntry('brinjal', 36, 41, 39, 'livechennai.com (Unverified Web Ref)'),
  refEntry('green-chilli', 61, 72, 67, 'livechennai.com (Unverified Web Ref)'),
  refEntry('cabbage', 33, 39, 36, 'livechennai.com (Unverified Web Ref)'),
  refEntry('drumstick', 77, 91, 84, 'livechennai.com (Unverified Web Ref)'),
  refEntry('beetroot', 40, 47, 44, 'livechennai.com (Unverified Web Ref)'),
  refEntry('ladies-finger', 30, 35, 33, 'livechennai.com (Unverified Web Ref)'),
  refEntry('cucumber', 31, 36, 34, 'livechennai.com (Unverified Web Ref)'),
  refEntry('bitter-gourd', 44, 52, 48, 'livechennai.com (Unverified Web Ref)'),
  // Fruits (per kg only; per-piece items excluded to avoid incorrect unit labels)
  refEntry('apple', 130, 130, 130, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('banana', 30, 70, 50, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('pomegranate', 125, 125, 125, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('grapes', 130, 130, 130, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('orange', 65, 65, 65, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('guava', 50, 50, 50, 'vegetablemarketprice.com (Unverified Web Ref)'),
  refEntry('sapota', 49, 49, 49, 'vegetablemarketprice.com (Unverified Web Ref)'),
];

export const WEB_REFERENCE_BY_MARKET = {
  'paravai-madurai': MADURAI_REFS,
  'mattuthavani-madurai': MADURAI_REFS,
  'koyambedu-chennai': CHENNAI_REFS,
};

export const getWebReferenceForMarketAndCrop = (marketSlug, cropSlug) => {
  const list = WEB_REFERENCE_BY_MARKET[marketSlug] || [];
  return list.find((item) => item.slug === cropSlug) || null;
};

export const WEB_REFERENCE_REPORT_DATE = REPORT_DATE;

