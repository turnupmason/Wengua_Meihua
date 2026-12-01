import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Bundle id fixed 2026-11-28 (matches wengualabs.com); it cannot change after the first store upload.
  appId: 'com.wengualabs.wengua',
  appName: '问卦',
  webDir: 'dist',
  backgroundColor: '#14100c',
  ios: { contentInset: 'never' },
  android: { allowMixedContent: false },
  // Sign in with Apple and Google only; Facebook and X are not bundled (smaller app, no ad-ID SDK).
  plugins: { SocialLogin: { providers: { google: true, apple: true, facebook: false, twitter: false } } },
};

export default config;
