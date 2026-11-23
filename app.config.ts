import type { ConfigContext, ExpoConfig } from 'expo/config';

// The app identifier is permanent once the app is released. See tech_stack.md §6.4 and manual_tasks.md A4.
const APP_IDENTIFIER = 'com.ourfoldapp.app';

// Expo project @alinanae/ourfold, created by `eas init`. Not a secret.
const EAS_PROJECT_ID = 'a961f9b1-4b75-4b0b-8d6a-0ebcaf6e0ff7';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Ourfold',
  slug: 'ourfold',
  owner: 'alinanae',
  version: '0.1.0',
  scheme: 'ourfold',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: APP_IDENTIFIER,
    supportsTablet: false,
    icon: './assets/expo.icon',
  },
  android: {
    package: APP_IDENTIFIER,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // google-services.json is added in manual_tasks H6 (Phase 4). Until then it is left out.
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
  },
  plugins: [
    'expo-router',
    'expo-localization',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#208AEF',
        image: './assets/images/splash-icon.png',
        imageWidth: 76,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: { projectId: EAS_PROJECT_ID },
  },
});
