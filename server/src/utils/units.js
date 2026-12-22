/**
 * Strict measurement unit conversion helpers.
 * Preserves the original source unit while computing normalized per-KG prices ONLY
 * when the unit is strictly convertible by weight.
 */

export const SUPPORTED_UNITS = ['kg', 'quintal', 'tonne'];

export const isValidUnit = (unit) => SUPPORTED_UNITS.includes(String(unit || '').toLowerCase());

/**
 * Converts a price in the given unit to price per 1 KG.
 * - kg: 1:1
 * - quintal: 1 quintal = 100 kg -> price / 100
 * - tonne: 1 tonne = 1000 kg -> price / 1000
 * Returns null if unit is unknown or price is not a valid positive number.
 */
export const convertToPricePerKg = (price, unit) => {
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return null;
  const u = String(unit || '').toLowerCase();
  if (u === 'kg') return Number(num.toFixed(2));
  if (u === 'quintal') return Number((num / 100).toFixed(2));
  if (u === 'tonne') return Number((num / 1000).toFixed(2));
  return null;
};

export const normalizePriceFields = ({ minPrice, maxPrice, modalPrice, unit }) => ({
  minPricePerKg: convertToPricePerKg(minPrice, unit),
  maxPricePerKg: convertToPricePerKg(maxPrice, unit),
  modalPricePerKg: convertToPricePerKg(modalPrice, unit),
});

