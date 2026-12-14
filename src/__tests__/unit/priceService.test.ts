import {fetchPrice} from '@/services/PriceService';
import {zeroizeDecryptedKeys} from '@/utils/security.utils';
import AsyncStorage from '@react-native-async-storage/async-storage';

describe('PriceService & Security Zeroization', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('PriceService cascading fallback URLs', () => {
    it('should successfully fetch price from SteemWorld at Layer 1', async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes('steemworld.org/ticker')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                STEEM_USD: {price: 0.25, change_24h: 2.5, volume_24h: 1000000},
                SBD_USD: {price: 1.05, change_24h: 0.5, volume_24h: 50000},
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('steemworld');
      expect(price.steem).toBe(0.25);
      expect(price.sbd).toBe(1.05);
      expect(price.isApproximate).toBe(false);
    });

    it('should fallback SBD price to 1.0 when SteemWorld returns non-positive or missing SBD price', async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes('steemworld.org/ticker')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                STEEM_USD: {price: 0.25, change_24h: 2.5, volume_24h: 1000000},
                SBD_USD: {price: 0},
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('steemworld');
      expect(price.steem).toBe(0.25);
      expect(price.sbd).toBe(1.0);
    });

    it('should reject internal market SBD/STEEM ratio payload and failover to CoinGecko USD prices', async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes('steemworld.org/ticker')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                code: 0,
                result: {latest: '0.10295663600525624'},
              }),
          } as unknown as Response);
        }
        if (url.includes('api.coingecko.com')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                steem: {usd: 0.0421},
                'steem-dollars': {usd: 0.4451},
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('coingecko');
      expect(price.steem).toBe(0.0421);
      expect(price.sbd).toBe(0.4451);
    });

    it('should failover to CoinGecko with correct query string when SteemWorld fails', async () => {
      const requestedUrls: string[] = [];

      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrls.push(url);
        if (url.includes('steemworld.org/ticker')) {
          return Promise.resolve({
            ok: false,
            status: 503,
          } as unknown as Response);
        }
        if (url.includes('api.coingecko.com')) {
          // Verify URL does not have duplicated path segment
          expect(url).not.toContain('/simple/price/simple/price');
          expect(url).toContain('/simple/price?ids=steem,steem-dollars&vs_currencies=usd');
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                steem: {usd: 0.22},
                'steem-dollars': {usd: 0.98},
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('coingecko');
      expect(price.steem).toBe(0.22);
      expect(price.sbd).toBe(0.98);
      expect(price.isApproximate).toBe(false);
    });

    it('should fallback SBD price to 1.0 when CoinGecko returns negative or 0 SBD price', async () => {
      global.fetch = jest.fn().mockImplementation((url: string) => {
        if (url.includes('steemworld.org/ticker')) {
          return Promise.resolve({ok: false, status: 503} as unknown as Response);
        }
        if (url.includes('api.coingecko.com')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                steem: {usd: 0.22},
                'steem-dollars': {usd: -0.5},
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('coingecko');
      expect(price.steem).toBe(0.22);
      expect(price.sbd).toBe(1.0);
    });

    it('should failover to Binance with correct query string when SteemWorld and CoinGecko fail', async () => {
      const requestedUrls: string[] = [];

      global.fetch = jest.fn().mockImplementation((url: string) => {
        requestedUrls.push(url);
        if (url.includes('steemworld.org/ticker') || url.includes('api.coingecko.com')) {
          return Promise.resolve({
            ok: false,
            status: 500,
          } as unknown as Response);
        }
        if (url.includes('api.binance.com')) {
          // Verify URL does not have duplicated path segment
          expect(url).not.toContain('/ticker/price/ticker/price');
          expect(url).toContain('/ticker/price?symbol=STEEMUSDT');
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                symbol: 'STEEMUSDT',
                price: '0.21500000',
              }),
          } as unknown as Response);
        }
        return Promise.reject(new Error('Unexpected URL'));
      });

      const price = await fetchPrice();
      expect(price.source).toBe('binance');
      expect(price.steem).toBe(0.215);
      expect(price.sbd).toBe(1.0);
      expect(price.isApproximate).toBe(false);
    });
  });

  describe('zeroizeDecryptedKeys', () => {
    it('should overwrite all key fields (posting, active, memo, owner) with empty strings after nulling', () => {
      const keys = {
        posting: '5JRaypasxMx1L97ZAfqY884bTnznAmuVEguCgkMm8WVStUst5Z',
        active: '5HxWvvHGFiHHij46PBQBaP8SQ4SSzmDxocXDUMPJqKinMQT3Z',
        memo: '5KQwrPbwdL6PhXujxW37FSSQZ1JiwsST4cqQzDeyXtP79zkvFD3',
        owner: '5J3mBbAH58CpQ3Y5RNJpUKPE62SQ5tfcvU2JpbnkeyhfsYB1Jcn',
      };

      zeroizeDecryptedKeys(keys);

      expect(keys.posting).toBe('');
      expect(keys.active).toBe('');
      expect(keys.memo).toBe('');
      expect(keys.owner).toBe('');
    });

    it('should handle partial or missing keys safely', () => {
      const keys = {
        posting: '5JRaypasxMx1L97ZAfqY884bTnznAmuVEguCgkMm8WVStUst5Z',
      };

      expect(() => {
        zeroizeDecryptedKeys(keys);
      }).not.toThrow();
      expect(keys.posting).toBe('');

      expect(() => {
        zeroizeDecryptedKeys(null);
      }).not.toThrow();
      expect(() => {
        zeroizeDecryptedKeys(undefined);
      }).not.toThrow();
    });
  });
});
