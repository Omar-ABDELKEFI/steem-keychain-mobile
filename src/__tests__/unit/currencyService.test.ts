import {
  fetchRates,
  convertUsdTo,
  getCurrencyDisplayInfo,
  getSupportedCurrencies,
  hasRates,
  getRatesRecord,
  fetchRatesRecord,
} from '@/services/CurrencyService';
import AsyncStorage from '@react-native-async-storage/async-storage';

describe('CurrencyService & Multi-Currency System', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('should fetch and parse rates from SteemWorld correctly', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          timestamp: Date.now(),
          data: [
            {
              id: 'united-states-dollar',
              symbol: 'USD',
              currencySymbol: '$',
              type: 'fiat',
              rateUsd: '1.0',
            },
            {
              id: 'euro',
              symbol: 'EUR',
              currencySymbol: '€',
              type: 'fiat',
              rateUsd: '1.08',
            },
            {
              id: 'bitcoin',
              symbol: 'BTC',
              currencySymbol: '₿',
              type: 'crypto',
              rateUsd: '65000.0',
            },
          ],
        }),
    });

    const rates = await fetchRates();
    expect(rates).not.toBeNull();
    expect(rates?.size).toBe(3);
    expect(rates?.get('EUR')?.rateUsd).toBe(1.08);
    expect(hasRates()).toBe(true);

    const record = getRatesRecord();
    expect(record?.EUR.rateUsd).toBe(1.08);
  });

  it('should convert USD to target currency accurately', () => {
    // 100 USD at EUR rate 1.08 USD/EUR -> 100 / 1.08
    const converted = convertUsdTo(100, 'EUR');
    expect(converted).toBeCloseTo(100 / 1.08, 2);

    // Converting to USD should return exact amount
    expect(convertUsdTo(50, 'USD')).toBe(50);
  });

  it('should fall back to baseline rates when network and cache fail', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));
    await AsyncStorage.clear();

    const record = await fetchRatesRecord();
    expect(record).not.toBeNull();
    expect(record?.USD.rateUsd).toBe(1.0);
    expect(record?.EUR.rateUsd).toBe(1.08);
    expect(hasRates()).toBe(true);
  });

  it('should return display info correctly for prefixed and postfixed currencies', () => {
    const eurInfo = getCurrencyDisplayInfo('EUR');
    expect(eurInfo.symbol).toBe('EUR');
    expect(eurInfo.displaySymbol).toBe('€');
    expect(eurInfo.prefixed).toBe(true);

    const sekInfo = getCurrencyDisplayInfo('SEK');
    expect(sekInfo.symbol).toBe('SEK');
    expect(sekInfo.prefixed).toBe(false);
  });

  it('should list popular supported currencies in designated order', () => {
    const supported = getSupportedCurrencies();
    expect(supported.length).toBeGreaterThan(0);
    expect(supported[0].symbol).toBe('USD');
  });
});
