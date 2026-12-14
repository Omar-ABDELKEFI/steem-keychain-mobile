// src/__tests__/mocks/rpc-client.ts
import type {ExtendedAccount} from '@steempro/dsteem';

export const mockRpcClient = {
  database: {
    getAccounts: jest.fn((usernames: string[]): Promise<ExtendedAccount[]> => {
      return Promise.resolve(
        usernames.map(name => ({
          name,
          balance: '100.000 STEEM',
          sbd_balance: '50.000 SBD',
          vesting_shares: '1000000.000000 VESTS',
          // ... add other required fields
        })) as unknown as ExtendedAccount[],
      );
    }),
    getDynamicGlobalProperties: jest.fn(() =>
      Promise.resolve({
        head_block_number: 80000000,
        time: '2025-01-01T00:00:00',
        current_supply: '400000000.000 STEEM',
      }),
    ),
  },
  broadcast: {
    transfer: jest.fn(() => Promise.resolve({id: 'mock-tx-id', block_num: 80000001})),
    vote: jest.fn(() => Promise.resolve({id: 'mock-tx-id', block_num: 80000001})),
  },
  call: jest.fn(),
};
