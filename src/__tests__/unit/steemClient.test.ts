import {SteemClient, RpcApiError, InsufficientRCError} from '@/services/steem/SteemClient';
import {SteemDataService, parseRows} from '@/services/steem/SteemDataService';
import type * as dsteem from '@steempro/dsteem';

describe('SteemClient Failover & RPC Pipeline', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('should return result on successful first attempt', async () => {
    const client = SteemClient.getInstance();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 1,
          jsonrpc: '2.0',
          result: [{name: 'alice', post_count: 42}],
        }),
    });

    const account = await client.getAccount('alice');
    expect(account).toEqual({name: 'alice', post_count: 42});
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('should failover to next node on network error', async () => {
    const client = SteemClient.getInstance();
    const currentNode = client.getCurrentNode();

    let attempts = 0;
    global.fetch = jest.fn().mockImplementation(() => {
      attempts++;
      if (attempts === 1) {
        return Promise.reject(new Error('Network request failed'));
      }
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 1,
            jsonrpc: '2.0',
            result: [{name: 'bob'}],
          }),
      } as unknown as Response);
    });

    const account = await client.getAccount('bob');
    expect(account).toEqual({name: 'bob'});
    expect(attempts).toBe(2);
    // Node should have rotated
    expect(client.getCurrentNode()).not.toBe(currentNode);
  });

  it('should fail fast without node cycling on consensus RpcApiError', async () => {
    const client = SteemClient.getInstance();

    let calls = 0;
    global.fetch = jest.fn().mockImplementation(() => {
      calls++;
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            id: 1,
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'Assert Exception:missing required active authority',
            },
          }),
      } as unknown as Response);
    });

    await expect(client.getAccount('alice')).rejects.toThrow(RpcApiError);
    // Should NOT cycle through all nodes for a deterministic assertion error
    expect(calls).toBe(1);
  });

  it('should convert RC errors to InsufficientRCError', async () => {
    const client = SteemClient.getInstance();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 1,
          jsonrpc: '2.0',
          error: {
            code: -32000,
            message: 'plugin exception: rc_plugin: has_mana failed',
          },
        }),
    });

    await expect(client.getAccount('alice')).rejects.toThrow(InsufficientRCError);
  });

  it('should handle duplicate transaction on broadcast gracefully', async () => {
    const client = SteemClient.getInstance();

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          id: 1,
          jsonrpc: '2.0',
          error: {
            code: -32000,
            message: 'Assert Exception: duplicate transaction check failed',
          },
        }),
    });

    const dummyTx = {
      ref_block_num: 1234,
      ref_block_prefix: 5678,
      expiration: '2026-11-14T19:00:00',
      operations: [],
      extensions: [],
      signatures: ['sig1'],
      transaction_id: 'tx_hash_12345',
    } as unknown as dsteem.SignedTransaction;

    const res = await client.broadcastTransaction(dummyTx);
    expect(res.id).toBe('tx_hash_12345');
    expect(res.block_num).toBe(1234);
  });

  it('should call condenser_api.list_proposals and list_proposal_votes correctly', async () => {
    const client = SteemClient.getInstance();

    global.fetch = jest.fn().mockImplementation((_url: string, options: {body?: string}) => {
      const body = JSON.parse(options.body ?? '{}') as {method?: string};
      if (body.method === 'condenser_api.list_proposals') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({id: 1, result: [{proposal_id: 10}]}),
        } as unknown as Response);
      }
      if (body.method === 'condenser_api.list_proposal_votes') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({id: 1, result: [{id: 99}]}),
        } as unknown as Response);
      }
      return Promise.reject(new Error('Unknown method'));
    });

    const proposals = await client.listProposals();
    expect(proposals).toEqual([{proposal_id: 10}]);

    const votes = await client.listProposalVotes('voter1');
    expect(votes).toEqual([{id: 99}]);
  });

  it('should coalesce concurrent identical read RPCs but execute sequential calls cleanly', async () => {
    const client = SteemClient.getInstance();

    global.fetch = jest.fn().mockImplementation(
      () =>
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              json: () =>
                Promise.resolve({
                  id: 1,
                  jsonrpc: '2.0',
                  result: [{name: 'alice', post_count: 1}],
                }),
            });
          }, 15);
        }),
    );

    const [a1, a2, a3] = await Promise.all([
      client.getAccount('alice'),
      client.getAccount('alice'),
      client.getAccount('alice'),
    ]);

    expect(a1).toEqual({name: 'alice', post_count: 1});
    expect(a2).toEqual({name: 'alice', post_count: 1});
    expect(a3).toEqual({name: 'alice', post_count: 1});
    expect(global.fetch).toHaveBeenCalledTimes(1);

    await client.getAccount('alice');
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('should coalesce concurrent identical SDS GET requests and parseRows camelCase keys', async () => {
    const mockFetch = jest.fn().mockImplementation(
      () =>
        new Promise(resolve => {
          setTimeout(() => {
            resolve({
              ok: true,
              json: () =>
                Promise.resolve({
                  code: 0,
                  result: {
                    cols: {from_account: 0, amount_vests: 1},
                    rows: [
                      ['alice', 100],
                      ['bob', 250],
                    ],
                  },
                }),
            });
          }, 15);
        }),
    );
    global.fetch = mockFetch;

    const [d1, d2] = await Promise.all([
      SteemDataService.getIncomingDelegations('carol', 50),
      SteemDataService.getIncomingDelegations('carol', 50),
    ]);

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(d1).toEqual([
      {fromAccount: 'alice', amountVests: 100},
      {fromAccount: 'bob', amountVests: 250},
    ]);
    expect(d2).toEqual(d1);

    const emptyParsed = parseRows({cols: {from_account: 0}, rows: []});
    expect(emptyParsed).toEqual([]);
  });
});
