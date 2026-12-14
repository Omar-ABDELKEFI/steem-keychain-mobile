import {SteemDataService} from '@/services/steem/SteemDataService';

describe('SteemDataService Ledger & Activity Pipeline', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('should fetch and combine all transaction types in getWalletHistory', async () => {
    global.fetch = jest.fn().mockImplementation((url: string) => {
      // Incoming transfers
      if (url.includes('/getTransfersByTypeTo/transfer/alice')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              result: {
                cols: {time: 0, from: 1, to: 2, amount: 3, unit: 4, memo: 5},
                rows: [[1700000000, 'bob', 'alice', 10, 'STEEM', 'test incoming']],
              },
            }),
        } as unknown as Response);
      }
      // Outgoing transfers
      if (url.includes('/getTransfersByTypeFrom/transfer/alice')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              result: {
                cols: {time: 0, from: 1, to: 2, amount: 3, unit: 4, memo: 5},
                rows: [[1700001000, 'alice', 'charlie', 5, 'SBD', 'test outgoing']],
              },
            }),
        } as unknown as Response);
      }
      // Outgoing power ups
      if (url.includes('/getTransfersByTypeFrom/transfer_to_vesting/alice')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              result: {
                cols: {time: 0, from: 1, to: 2, amount: 3, unit: 4},
                rows: [[1700002000, 'alice', 'david', 25, 'STEEM']],
              },
            }),
        } as unknown as Response);
      }
      // Outgoing savings deposits
      if (url.includes('/getTransfersByTypeFrom/transfer_to_savings/alice')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              code: 0,
              result: {
                cols: {time: 0, from: 1, to: 2, amount: 3, unit: 4, memo: 5},
                rows: [[1700003000, 'alice', 'alice', 50, 'STEEM', 'to savings']],
              },
            }),
        } as unknown as Response);
      }

      // Default empty rows for other types
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({code: 0, result: {cols: {}, rows: []}}),
      } as unknown as Response);
    });

    const history = await SteemDataService.getWalletHistory('alice', 10);
    expect(history.length).toBe(4);
    // Should be sorted descending by timestamp
    expect(history[0].time).toBe(1700003000); // savings deposit
    expect(history[0].type).toBe('savings_deposit');
    expect(history[1].time).toBe(1700002000); // power up to david
    expect(history[1].type).toBe('power_up');
    expect(history[1].to).toBe('david');
    expect(history[2].time).toBe(1700001000); // outgoing transfer
    expect(history[2].type).toBe('transfer_out');
    expect(history[3].time).toBe(1700000000); // incoming transfer
    expect(history[3].type).toBe('transfer_in');
  });

  it('should verify witness existence with isWitness', async () => {
    global.fetch = jest.fn().mockImplementation((url: string) => {
      if (url.includes('good-witness')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({code: 0, result: {owner: 'good-witness'}}),
        } as unknown as Response);
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({code: 0, result: null}),
      } as unknown as Response);
    });

    expect(await SteemDataService.isWitness('good-witness')).toBe(true);
    expect(await SteemDataService.isWitness('nobody')).toBe(false);
  });
});
