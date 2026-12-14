import {device, element, by, expect} from 'detox';

describe('Transfer Flow', () => {
  beforeAll(async () => {
    await device.launchApp({newInstance: false});
    // Assume already logged in from login flow
  });

  it('should navigate to transfer screen', async () => {
    await element(by.id('transfer-button')).tap();
    await expect(element(by.id('transfer-screen'))).toBeVisible();
  });

  // --- Unhappy Paths ---
  it('should show error for empty amount', async () => {
    await element(by.id('transfer-recipient')).replaceText('testaccount');
    await element(by.id('transfer-amount')).replaceText('');
    await element(by.id('transfer-submit')).tap();
    await expect(element(by.id('transfer-error'))).toBeVisible();
  });

  it('should show error for negative amount', async () => {
    await element(by.id('transfer-recipient')).replaceText('testaccount');
    await element(by.id('transfer-amount')).replaceText('-1.000');
    await element(by.id('transfer-submit')).tap();
    await expect(element(by.id('transfer-error'))).toBeVisible();
  });

  it('should show error for insufficient balance', async () => {
    await element(by.id('transfer-recipient')).replaceText('testaccount');
    await element(by.id('transfer-amount')).replaceText('99999999.000');
    await element(by.id('transfer-submit')).tap();
    await expect(element(by.id('transfer-error'))).toBeVisible();
  });

  it('should show error for invalid recipient', async () => {
    await element(by.id('transfer-recipient')).replaceText('invalid_user!@#');
    await element(by.id('transfer-amount')).replaceText('0.001');
    await element(by.id('transfer-submit')).tap();
    await expect(element(by.id('transfer-error'))).toBeVisible();
  });

  // --- Happy Path ---
  it('should fill in valid transfer form', async () => {
    await element(by.id('transfer-recipient')).replaceText('testaccount');
    await element(by.id('transfer-amount')).replaceText('0.001');
    await element(by.id('transfer-memo')).replaceText('E2E test transfer');
  });

  it('should show confirmation dialog', async () => {
    await element(by.id('transfer-submit')).tap();
    await expect(element(by.id('transfer-confirm-dialog'))).toBeVisible();
    await expect(element(by.text('0.001 STEEM'))).toBeVisible();
    await expect(element(by.text('testaccount'))).toBeVisible();
  });

  it('should complete transfer on confirm', async () => {
    await element(by.id('confirm-button')).tap();
    await expect(element(by.id('transfer-success'))).toBeVisible();
  });
});
