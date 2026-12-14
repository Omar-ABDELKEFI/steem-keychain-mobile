import {device} from 'detox';

beforeAll(async () => {
  // Blacklist URLs used by React Native NetInfo and others for reachability checks
  // This prevents Detox from timing out with AppNotIdleException due to background network polling
  await device.setURLBlacklist([
    '.*clients3.google.com.*',
    '.*connectivitycheck.gstatic.com.*',
    '.*apple.com.*',
    '.*captive.apple.com.*',
  ]);
});
