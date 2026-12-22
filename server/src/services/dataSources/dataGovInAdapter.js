import axios from 'axios';
import { env } from '../../config/env.js';
import { BaseDataSourceAdapter } from './baseAdapter.js';

/**
 * Official AGMARKNET daily mandi prices via Government Open Data Platform (data.gov.in).
 * Documentation: register a free account at https://data.gov.in to obtain DATA_GOV_IN_API_KEY.
 */
export class DataGovInAdapter extends BaseDataSourceAdapter {
  constructor(resourceId = env.dataGovInResourceId) {
    super('data_gov_in_agmarknet', 'AGMARKNET via data.gov.in');
    this.resourceId = resourceId;
  }

  isConfigured() {
    return Boolean(env.dataGovInApiKey && this.resourceId);
  }

  async fetchRawRecords({ state = 'Tamil Nadu', district = '', limit = 500, offset = 0 } = {}) {
    if (!this.isConfigured()) {
      return {
        skipped: true,
        reason:
          'DATA_GOV_IN_API_KEY is not configured in server/.env. Register for a free API key at https://data.gov.in.',
        records: [],
      };
    }

    const url = `https://api.data.gov.in/resource/${encodeURIComponent(this.resourceId)}`;
    const params = {
      'api-key': env.dataGovInApiKey,
      format: 'json',
      limit,
      offset,
      'filters[state]': state,
    };

    if (district) {
      params['filters[district]'] = district;
    }

    const response = await axios.get(url, {
      params,
      timeout: 15000,
      headers: { Accept: 'application/json' },
    });

    const payload = response.data || {};
    const records = Array.isArray(payload.records) ? payload.records : [];

    return {
      skipped: false,
      total: Number(payload.total) || records.length,
      records,
    };
  }
}

