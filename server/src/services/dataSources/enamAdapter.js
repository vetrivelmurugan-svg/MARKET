import { BaseDataSourceAdapter } from './baseAdapter.js';

/**
 * Clean integration placeholder for e-NAM (National Agriculture Market).
 * e-NAM does not currently provide an open keyless public JSON API for automated polling.
 */
export class EnamAdapter extends BaseDataSourceAdapter {
  constructor() {
    super('enam_future', 'e-NAM Live Price Portal');
  }

  isConfigured() {
    return false;
  }

  async fetchRawRecords() {
    return {
      skipped: true,
      reason:
        'e-NAM does not expose an open public JSON API. Use the official data.gov.in AGMARKNET adapter instead.',
      records: [],
    };
  }
}

