import { sanitizePlainValue } from '../utils/sanitize.js';

/**
 * Middleware that strips MongoDB injection operators ($, .) and prototype pollution
 * keys from incoming request bodies, query strings, and route parameters.
 */
export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizePlainValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizePlainValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizePlainValue(req.params);
  }
  return next();
};

