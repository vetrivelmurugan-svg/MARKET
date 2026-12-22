/**
 * Base contract for approved agricultural market-price data source adapters.
 * Future official sources should implement this shape.
 */
export class BaseDataSourceAdapter {
  constructor(code, name) {
    this.code = code;
    this.name = name;
  }

  isConfigured() {
    return false;
  }

  // eslint-disable-next-line no-unused-vars
  async fetchRawRecords(_options = {}) {
    throw new Error(`${this.name} adapter has not implemented fetchRawRecords()`);
  }
}

