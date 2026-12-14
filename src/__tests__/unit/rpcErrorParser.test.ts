import {parseRPCError} from '@/utils/rpcErrorParser.utils';

describe('rpcErrorParser Nested JSON & Authority Handling', () => {
  it('should parse nested JSON errors with stack messages', () => {
    const raw = JSON.stringify({
      error: {
        code: -32000,
        message: 'Assert Exception',
        data: {
          code: 10,
          stack: [
            {
              format: 'duplicate transaction check failed: ${tx}',
              data: {tx: '123'},
            },
          ],
        },
      },
    });

    const parsed = parseRPCError(raw);
    expect(parsed.title).toBe('Duplicate Transaction');
  });

  it('should guide user to Settings -> Manage Accounts on Owner key error', () => {
    const error = 'missing required owner authority';
    const parsed = parseRPCError(error);
    expect(parsed.title).toBe('Owner Key Required');
    expect(parsed.message).toContain('Settings → Manage Accounts');
  });

  it('should handle Active and Posting key missing errors with actionable guidance', () => {
    const activeErr = parseRPCError('Missing Active Authority alice auth={...}');
    expect(activeErr.title).toBe('Active Key Required');
    expect(activeErr.message).toContain('Settings → Manage Accounts');

    const postingErr = parseRPCError('missing required posting authority');
    expect(postingErr.title).toBe('Posting Key Required');
    expect(postingErr.message).toContain('Settings → Manage Accounts');
  });

  it('should parse NAI formatted balance errors', () => {
    const raw =
      'available >= -delta: Account alice does not have sufficient funds for transfer {"amount":"10000","precision":3,"nai":"@@000000021"} {"amount":"2500","precision":3,"nai":"@@000000021"}';
    const parsed = parseRPCError(raw);
    expect(parsed.title).toBe('Insufficient Balance');
    expect(parsed.message).toContain('Required: 10.000 STEEM');
    expect(parsed.message).toContain('Available: 2.500 STEEM');
  });

  it('should handle self delegation or proxy errors', () => {
    const delErr = parseRPCError('delegator != delegatee: cannot delegate to yourself');
    expect(delErr.title).toBe('Cannot Delegate to Yourself');

    const proxyErr = parseRPCError('proxy != account: cannot proxy to self');
    expect(proxyErr.title).toBe('Cannot Proxy to Yourself');
  });
});
