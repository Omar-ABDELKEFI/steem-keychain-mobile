import {
  withCommas,
  formatBalance,
  formatBalanceCurrency,
  signedNumber,
  truncateString,
  formatLargeNumber,
  formatPercentage,
} from '@/utils/format.utils';

describe('format.utils Precision & Notation Protection', () => {
  it('should preserve exact requested decimals with withCommas', () => {
    expect(withCommas('100.000', 3)).toBe('100.000');
    expect(withCommas('1000', 3)).toBe('1,000.000');
    expect(withCommas('1234567.89', 3)).toBe('1,234,567.890');
    expect(withCommas('1234567.89', 0)).toBe('1,234,568');
  });

  it('should prevent exponential scientific notation on very small numbers', () => {
    expect(withCommas('0.0000001', 6)).toBe('0.000000');
    expect(withCommas('0.00001', 5)).toBe('0.00001');
    expect(withCommas('1e-7', 6)).toBe('0.000000');
  });

  it('should handle negative numbers correctly with withCommas', () => {
    expect(withCommas('-1000.5', 3)).toBe('-1,000.500');
    expect(withCommas('-50', 2)).toBe('-50.00');
  });

  it('should handle invalid or NaN gracefully', () => {
    expect(withCommas('abc', 3)).toBe('0.000');
    expect(withCommas('', 3)).toBe('0.000');
  });

  it('should format balance based on threshold (>1000 has 0 decimals)', () => {
    expect(formatBalance(500.123)).toBe('500.123');
    expect(formatBalance(5000)).toBe('5,000');
    expect(formatBalance('invalid')).toBe('0.000');
  });

  it('should format balance with currency suffix', () => {
    expect(formatBalanceCurrency('1250.500 STEEM')).toBe('1,251 STEEM');
    expect(formatBalanceCurrency('25.100 SBD')).toBe('25.100 SBD');
  });

  it('should format signed numbers with spaces', () => {
    expect(signedNumber(10)).toBe('+ 10');
    expect(signedNumber(-10)).toBe('- 10');
  });

  it('should truncate strings properly', () => {
    expect(truncateString('Hello world', 8)).toBe('Hello...');
    expect(truncateString('Short', 10)).toBe('Short');
  });

  it('should format large numbers with abbreviations', () => {
    expect(formatLargeNumber(1500)).toBe('1.50K');
    expect(formatLargeNumber(2500000)).toBe('2.50M');
    expect(formatLargeNumber(3500000000)).toBe('3.50B');
  });

  it('should format percentage with exact decimals', () => {
    expect(formatPercentage(12.3456, 2)).toBe('12.35%');
  });
});
