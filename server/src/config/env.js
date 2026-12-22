import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) =>
  (raw || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  trustProxy: (process.env.TRUST_PROXY || 'false').toLowerCase() === 'true',
  clientOrigins: parseOrigins(process.env.CLIENT_ORIGIN),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  dataGovInApiKey: process.env.DATA_GOV_IN_API_KEY?.trim() || '',
  dataGovInResourceId:
    process.env.DATA_GOV_IN_RESOURCE_ID?.trim() ||
    '9ef84268-d588-465a-a308-a864a43d0070',
  enableAutoSync: (process.env.ENABLE_AUTO_SYNC || 'true').toLowerCase() === 'true',
  enableWebReferencePreview:
    (process.env.ENABLE_WEB_REFERENCE_PREVIEW || 'false').toLowerCase() === 'true' &&
    (process.env.NODE_ENV || 'development') !== 'production',
  priceSyncCron: process.env.PRICE_SYNC_CRON?.trim() || '0 */6 * * *',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || '12h',
  adminSetupToken: process.env.ADMIN_SETUP_TOKEN?.trim() || '',
  seedAdminName: process.env.SEED_ADMIN_NAME?.trim() || 'Vivasayi Admin',
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL?.trim() || '',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD?.trim() || '',
};
