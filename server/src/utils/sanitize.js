/**
 * Input sanitization & regex escaping utilities.
 * Protects MongoDB queries from NoSQL operator injection ($, . keys),
 * prototype pollution (__proto__, constructor, prototype), and ReDoS attacks.
 */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const escapeRegex = (input) =>
  String(input || '')
    .slice(0, 100) // cap max search length against ReDoS
    .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const sanitizePlainValue = (value) => {
  if (Array.isArray(value)) {
    return value.map(sanitizePlainValue);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      if (key.startsWith('$') || key.includes('.')) continue;
      clean[key] = sanitizePlainValue(val);
    }
    return clean;
  }
  return value;
};

