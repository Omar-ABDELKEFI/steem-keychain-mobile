import {device, element, by, expect, waitFor} from 'detox';

describe('Browser Flow', () => {
  beforeAll(async () => {
    await device.launchApp({newInstance: false});
  });

  it('should navigate to browser screen', async () => {
    await element(by.id('browser-tab')).tap();
    await expect(element(by.id('browser-screen'))).toBeVisible();
  });

  it('should reject malicious URLs', async () => {
    await element(by.id('browser-url-bar')).tap();
    await element(by.id('browser-url-input')).replaceText('javascript:alert(1)');
    await element(by.id('browser-go-button')).tap();
    // Assuming the app shows an error toast or similar for malicious URLs
    await expect(element(by.id('browser-error-message'))).toBeVisible();
  });

  it('should load a valid URL in the browser', async () => {
    await element(by.id('browser-url-input')).replaceText('https://steemit.com');
    await element(by.id('browser-go-button')).tap();
    // Wait for WebView to load
    await waitFor(element(by.id('browser-webview')))
      .toBeVisible()
      .withTimeout(15000);
  });

  it('should display bridge request dialog when dApp triggers keychain', async () => {
    // This test requires a test dApp page that triggers a keychain request
    // The bridge request dialog should appear for user approval
    await expect(element(by.id('bridge-request-dialog'))).toBeVisible();
  });

  it('should handle rejecting a bridge request', async () => {
    await expect(element(by.id('bridge-reject-button'))).toBeVisible();
    await element(by.id('bridge-reject-button')).tap();
    // Dialog should dismiss and we should be back at browser
    await expect(element(by.id('bridge-request-dialog'))).not.toBeVisible();
    await expect(element(by.id('browser-screen'))).toBeVisible();
  });

  it('should handle accepting a bridge request', async () => {
    // Trigger another request for the accept test
    // Assuming test setup automatically queues another request or we reload
    await element(by.id('browser-go-button')).tap();
    await waitFor(element(by.id('bridge-request-dialog')))
      .toBeVisible()
      .withTimeout(15000);

    await expect(element(by.id('bridge-accept-button'))).toBeVisible();
    await element(by.id('bridge-accept-button')).tap();

    // Dialog should dismiss and action success should be indicated (or back to browser)
    await expect(element(by.id('bridge-request-dialog'))).not.toBeVisible();
    await expect(element(by.id('browser-screen'))).toBeVisible();
  });
});
