import {
  validateAmount,
  subtractSteemPowerReserve,
  sanitizeAmount,
  sanitizeUsername,
  getTransferWarnings,
  beautifyTransferError,
  formatAmountForBroadcast,
} from '@/utils/transfer.utils';

describe('transfer.utils Validation & Warnings', () => {
  it('keeps a 5 SP reserve and floors the available amount at zero', () => {
    expect(subtractSteemPowerReserve('1424.878')).toBeCloseTo(1419.878, 3);
    expect(subtractSteemPowerReserve('5.000')).toBe(0);
    expect(subtractSteemPowerReserve('2.000')).toBe(0);
  });

  it('should validate amounts strictly with max 3 decimals and positive limits', () => {
    expect(validateAmount('10', 100)).toBeNull();
    expect(validateAmount('10.5', 100)).toBeNull();
    expect(validateAmount('10.123', 100)).toBeNull();

    // Invalid formatting
    expect(validateAmount('1.2.3', 100)).toBe(
      'Invalid amount format. Maximum 3 decimal places allowed.',
    );
    expect(validateAmount('10.1234', 100)).toBe(
      'Invalid amount format. Maximum 3 decimal places allowed.',
    );
    expect(validateAmount('12abc', 100)).toBe(
      'Invalid amount format. Maximum 3 decimal places allowed.',
    );

    // Negative, zero, empty, overflow
    expect(validateAmount('', 100)).toBe('Please enter an amount.');
    expect(validateAmount('0', 100)).toBe('Amount must be greater than zero.');
    expect(validateAmount('-5', 100)).toBe(
      'Invalid amount format. Maximum 3 decimal places allowed.',
    );
    expect(validateAmount('150', 100)).toBe('Insufficient balance.');
  });

  it('should sanitize numeric amounts to valid 3-decimal strings', () => {
    expect(sanitizeAmount('12.3456')).toBe('12.345');
    expect(sanitizeAmount('abc12.5xyz')).toBe('12.5');
    expect(sanitizeAmount('0012.5')).toBe('12.5');
  });

  it('should sanitize Steem usernames', () => {
    expect(sanitizeUsername('  @Alice_Bob.1-2  ')).toBe('alicebob.1-2');
  });

  it('should generate exchange and self-transfer warnings', () => {
    const selfWarn = getTransferWarnings('alice', 'alice', 'memo');
    expect(selfWarn.some(w => w.type === 'selfTransfer')).toBe(true);

    const exchangeWarn = getTransferWarnings('alice', 'bittrex', '');
    expect(exchangeWarn.some(w => w.type === 'exchange')).toBe(true);

    const keyWarn = getTransferWarnings(
      'alice',
      'bob',
      '5JRaypasxMx1L97ZAfqY884bTnznAmuVEguCgkMm8WVStUst5Z5',
    );
    expect(keyWarn.some(w => w.type === 'keyInMemo')).toBe(true);
  });

  it('should format amounts properly for broadcast with exact 3 decimals', () => {
    expect(formatAmountForBroadcast('10', 'STEEM')).toBe('10.000 STEEM');
    expect(formatAmountForBroadcast('5.25', 'SBD')).toBe('5.250 SBD');
  });

  it('should beautify common RPC transfer errors', () => {
    expect(beautifyTransferError('insufficient funds')).toBe(
      'Insufficient balance for this transaction.',
    );
    expect(beautifyTransferError('missing required active authority')).toBe(
      'The active key is missing or incorrect.',
    );
    expect(beautifyTransferError('account does not exist')).toBe(
      'The specified account does not exist on the Steem blockchain.',
    );
    expect(
      beautifyTransferError(
        'Assert Exception:!o.approve: Vote currently exists, user must indicate a desire to reject witness.',
      ),
    ).toBe('You have already voted for this witness.');
    expect(
      beautifyTransferError(
        'Assert Exception:o.approve: Vote does not exist, user must indicate a desire to approve witness.',
      ),
    ).toBe('You have not voted for this witness.');
  });
});
