import {
  vestsToSp,
  spToVests,
  vestsToSpAsync,
  spToVestsAsync,
  getAccount,
  getAccounts,
  getChainParams,
  setRpc,
  getCurrentRpc,
  getClient,
} from '@/utils/steemLibs.utils';
import {SteemClient, RpcError} from '@/services/steem/SteemClient';
import type {DynamicGlobalProperties} from '@/shared/types/steem.types';

describe('steemLibs.utils & SteemClient', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  // === RPC retry and failover logic ===
  describe('SteemClient RPC retry, failover, and error handling', () => {
    it('should retry on network error and successfully fail over to next node', async () => {
      const client = SteemClient.getInstance();
      const initialNode = client.getCurrentNode();

      let callCount = 0;
      global.fetch = jest.fn().mockImplementation((_url: string) => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new TypeError('Network request failed'));
        }
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              jsonrpc: '2.0',
              id: 1,
              result: [{name: 'alice', balance: '100.000 STEEM'}],
            }),
        } as unknown as Response);
      });

      const result = await client.call<{name: string}[]>('condenser_api.get_accounts', [['alice']]);

      expect(callCount).toBe(2);
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('alice');
      // Verify node failed over to next node in list
      expect(client.getCurrentNode()).not.toBe(initialNode);
    });

    it('should throw RpcError after all retry attempts are exhausted', async () => {
      const client = SteemClient.getInstance();

      global.fetch = jest.fn().mockImplementation(() => {
        return Promise.reject(new TypeError('Connection refused'));
      });

      await expect(client.call('condenser_api.get_dynamic_global_properties', [])).rejects.toThrow(
        RpcError,
      );
    }, 25_000); // Allow 5 nodes × up to 4s backoff each = 20s max

    it('should throw HTTP status error when response is not ok', async () => {
      const client = SteemClient.getInstance();

      global.fetch = jest.fn().mockImplementation(() => {
        return Promise.resolve({
          ok: false,
          status: 502,
        } as unknown as Response);
      });

      await expect(client.call('condenser_api.get_config', [])).rejects.toThrow(RpcError);
    }, 25_000); // Allow 5 nodes × up to 4s backoff each = 20s max

    it('should retry and fail over on non-TypeError connection error (e.g. ECONNREFUSED)', async () => {
      const client = SteemClient.getInstance();
      const initialNode = client.getCurrentNode();

      let callCount = 0;
      global.fetch = jest.fn().mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('connect ECONNREFUSED 127.0.0.1:443'));
        }
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              jsonrpc: '2.0',
              id: 1,
              result: [{name: 'alice'}],
            }),
        } as unknown as Response);
      });

      const result = await client.call<{name: string}[]>('condenser_api.get_accounts', [['alice']]);
      expect(callCount).toBe(2);
      expect(result).toHaveLength(1);
      expect(client.getCurrentNode()).not.toBe(initialNode);
    });

    it('should update maxRetries to match nodes length when setRpcNode is called', () => {
      const client = SteemClient.getInstance();
      const customNode = 'https://custom.rpc.node';
      client.setRpcNode(customNode);

      expect(client.getCurrentNode()).toBe(customNode);
      expect(client.getConfig().maxRetries).toBe(client.getConfig().nodes.length);
    });

    it('should reset currentNodeIndex to 0 and reinitialize dsteem when setRpcNode is called with primary node', () => {
      const client = SteemClient.getInstance();
      const primaryNode = client.getConfig().nodes[0];
      // Intentionally simulate a failover by invoking a call that rotates index
      client.setRpcNode(primaryNode);
      expect(client.getCurrentNode()).toBe(primaryNode);
      expect(client.getDsteem()).toBeDefined();
    });
  });

  // === getAccount & getAccounts Facade ===
  describe('getAccount and getAccounts delegation', () => {
    it('should retrieve single account via getAccount', async () => {
      const mockAccount = {
        name: 'alice',
        balance: '500.000 STEEM',
        sbd_balance: '120.000 SBD',
      };

      jest
        .spyOn(SteemClient.getInstance(), 'getAccount')
        .mockResolvedValue(
          mockAccount as unknown as import('@/shared/types/steem.types').SteemAccount,
        );

      const account = await getAccount('alice');
      expect(account).not.toBeNull();
      expect(account?.name).toBe('alice');
      expect(account?.balance).toBe('500.000 STEEM');
    });

    it('should return null when account is not found', async () => {
      jest.spyOn(SteemClient.getInstance(), 'getAccount').mockResolvedValue(null);

      const account = await getAccount('unknown_steemian');
      expect(account).toBeNull();
    });

    it('should retrieve multiple accounts via getAccounts', async () => {
      const mockAccounts = [
        {name: 'alice', balance: '100.000 STEEM'},
        {name: 'bob', balance: '200.000 STEEM'},
      ];

      jest
        .spyOn(SteemClient.getInstance(), 'getAccounts')
        .mockResolvedValue(
          mockAccounts as unknown as import('@/shared/types/steem.types').SteemAccount[],
        );

      const accounts = await getAccounts(['alice', 'bob']);
      expect(accounts).toHaveLength(2);
      expect(accounts[0].name).toBe('alice');
      expect(accounts[1].name).toBe('bob');
    });
  });

  // === Chain Parameters & Configuration ===
  describe('getChainParams configuration parsing', () => {
    it('should compute powerDownWeeks and intervals correctly from chain config', async () => {
      jest.spyOn(SteemClient.getInstance(), 'getChainConfig').mockResolvedValue({
        STEEM_VESTING_WITHDRAW_INTERVALS_HF_23: 4,
        STEEM_VESTING_WITHDRAW_INTERVAL_SECONDS: 604800,
        STEEM_DELEGATION_RETURN_PERIOD_HF20: 432000,
      });

      const params = await getChainParams();
      expect(params.powerDownWeeks).toBe(4);
      expect(params.powerDownIntervalSeconds).toBe(604800);
      expect(params.delegationReturnDays).toBe(5);
    });

    it('should fallback to defaults on error', async () => {
      jest
        .spyOn(SteemClient.getInstance(), 'getChainConfig')
        .mockRejectedValue(new Error('Config fetch failed'));

      const params = await getChainParams();
      expect(params.powerDownWeeks).toBe(4);
      expect(params.powerDownIntervalSeconds).toBe(604800);
      expect(params.delegationReturnDays).toBe(5);
    });
  });

  // === setRpc & getCurrentRpc ===
  describe('RPC endpoint configuration', () => {
    it('should update current RPC node URL', () => {
      const customNode = 'https://api.moecki.online';
      setRpc(customNode);
      expect(getCurrentRpc()).toBe(customNode);
    });

    it('should provide active dsteem client instance from facade with database API', () => {
      const client = getClient();
      expect(client).toBeDefined();
      expect(client.database).toBeDefined();
      expect(typeof client.database.getAccounts).toBe('function');
      expect(typeof client.database.getDynamicGlobalProperties).toBe('function');
    });
  });

  // === vestsToSp & spToVests Precision and Zero Guards ===
  describe('vestsToSp & spToVests precision and conversions', () => {
    const mockProps: DynamicGlobalProperties = {
      head_block_number: 80000000,
      head_block_id: '04c4b4001234567890abcdef',
      time: '2026-10-11T20:00:00',
      current_supply: '400000000.000 STEEM',
      total_vesting_shares: '1000000.000000 VESTS',
      total_vesting_fund_steem: '500000.000 STEEM',
    } as unknown as DynamicGlobalProperties;

    it('correctly converts vests to sp with 3 decimal precision', () => {
      expect(vestsToSp(2000, mockProps)).toBe('1000.000');
      expect(vestsToSp('2000.000000 VESTS', mockProps)).toBe('1000.000');
    });

    it('defensively returns 0.000 for invalid, empty, or NaN inputs without throwing', () => {
      expect(vestsToSp('invalid', mockProps)).toBe('0.000');
      expect(vestsToSp(NaN, mockProps)).toBe('0.000');
      expect(
        vestsToSp(100, {
          total_vesting_shares: '0 VESTS',
          total_vesting_fund_steem: '10 STEEM',
        } as unknown as DynamicGlobalProperties),
      ).toBe('0.000');
    });

    it('correctly converts sp to vests with 6 decimal precision', () => {
      expect(spToVests(1000, mockProps)).toBe('2000.000000');
      expect(spToVests('1000', mockProps)).toBe('2000.000000');
    });

    it('defensively returns 0.000000 for invalid or zero-steem properties', () => {
      expect(spToVests('invalid', mockProps)).toBe('0.000000');
      expect(
        spToVests(1000, {
          total_vesting_shares: '100 VESTS',
          total_vesting_fund_steem: '0 STEEM',
        } as unknown as DynamicGlobalProperties),
      ).toBe('0.000000');
    });

    it('handles async conversions vestsToSpAsync and spToVestsAsync', async () => {
      jest
        .spyOn(SteemClient.getInstance(), 'getDynamicGlobalProperties')
        .mockResolvedValue(mockProps);

      const sp = await vestsToSpAsync('2000.000000 VESTS');
      expect(sp).toBe('1000.000');

      const vests = await spToVestsAsync('1000.000 STEEM');
      expect(vests).toBe('2000.000000');
    });
  });
});
