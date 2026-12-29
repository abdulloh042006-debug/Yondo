// Adds Firebase (Android push) only when google-services.json exists. The file is NOT in the repository (it is
// public): the APK workflow writes it from the GOOGLE_SERVICES_JSON Actions secret. Without it the app builds and
// runs with push switched off (docs/push-notifications.md).
const { existsSync } = require('node:fs');
const { join } = require('node:path');

module.exports = ({ config }) => {
  const firebase = existsSync(join(__dirname, 'google-services.json'));
  // The disposable emulator build must never replace a regular install or use a live service.
  if (process.env.YONDO_ANDROID_REVIEW === '1') {
    const host = 'http://127.0.0.1:8765';
    if (process.env.EXPO_PUBLIC_API_URL !== host || process.env.EXPO_PUBLIC_WEB_URL !== host ||
        process.env.EXPO_NO_DOTENV !== '1' || firebase || config.android.googleServicesFile) {
      throw new Error('Android review requires isolated loopback URLs, no dotenv and no Firebase');
    }
    return {
      ...config, name: 'Yondo Review', scheme: 'yondo-review',
      android: { ...config.android, package: 'uz.yondo.app.review' },
    };
  }
  if (!firebase) return config;
  return { ...config, android: { ...config.android, googleServicesFile: './google-services.json' } };
};
