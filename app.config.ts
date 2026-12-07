import type { ConfigContext, ExpoConfig } from 'expo/config';

// The app identifier is permanent once the app is released. See tech_stack.md §6.4 and manual_tasks.md A4.
const APP_IDENTIFIER = 'com.ourfoldapp.app';

// Expo project @alinanae/ourfold, created by `eas init`. Not a secret.
const EAS_PROJECT_ID = 'a961f9b1-4b75-4b0b-8d6a-0ebcaf6e0ff7';

// Google sign-in needs no native config on Android. On iPhone it needs the iOS client's reversed ID as a URL
// scheme, so the plugin is only added once that client exists (paused while Android-first).
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const googleSignInPlugin: [string, { iosUrlScheme: string }][] = googleIosClientId
  ? [
      [
        '@react-native-google-signin/google-signin',
        {
          iosUrlScheme: `com.googleusercontent.apps.${googleIosClientId.replace('.apps.googleusercontent.com', '')}`,
        },
      ],
    ]
  : [];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Ourfold',
  slug: 'ourfold',
  owner: 'alinanae',
  version: '0.1.0',
  scheme: 'ourfold',
  orientation: 'portrait',
  // "Two circles" (D14, ourfold-icons.html). Sources in assets/icon-src/*.svg; PNGs rendered with headless Edge (G-l).
  icon: './assets/images/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: APP_IDENTIFIER,
    supportsTablet: false,
    icon: {
      light: './assets/images/icon.png',
      dark: './assets/images/icon-dark.png',
      tinted: './assets/images/icon-tinted.png',
    },
  },
  android: {
    package: APP_IDENTIFIER,
    adaptiveIcon: {
      backgroundColor: '#F4EFE4', // cream
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // On-time reminders (ADR 008, owner's approval 2026-12-01): the user allows it in system settings. Never
    // USE_EXACT_ALARM (R37; Google Play only allows it for apps whose core feature is an alarm clock).
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM'],
    blockedPermissions: ['android.permission.USE_EXACT_ALARM'],
    // google-services.json is added in manual_tasks H6 (Phase 4). Until then it is left out.
    ...(process.env.GOOGLE_SERVICES_JSON
      ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON }
      : {}),
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-secure-store',
    // App lock (D13): Face ID on iPhone, fingerprint or face on Android (adds USE_BIOMETRIC). Needs a new dev build.
    ['expo-local-authentication', { faceIDPermission: 'Ourfold uses Face ID to open when App lock is on.' }],
    '@react-native-community/datetimepicker',
    // Local reminders everywhere; push once FCM (Android, manual_tasks H6) and APNs (iPhone) are set up.
    // Android's small icon: the two rings, white on transparent (D14); tinted olive `primary` (ADR 011).
    ['expo-notifications', { icon: './assets/images/notification-icon.png', color: '#5F6D2F' }],
    // Figtree (ADR 011): linked at build time, one file per weight. Font family names = file names
    // (`fonts` in src/ui/theme/tokens.ts). Needs a new dev build.
    [
      'expo-font',
      {
        fonts: [
          './assets/fonts/Figtree-Regular.ttf',
          './assets/fonts/Figtree-Medium.ttf',
          './assets/fonts/Figtree-SemiBold.ttf',
          './assets/fonts/Figtree-Bold.ttf',
        ],
      },
    ],
    ...googleSignInPlugin,
    [
      'expo-splash-screen',
      {
        backgroundColor: '#F4EFE4', // cream
        image: './assets/images/splash-icon.png',
        imageWidth: 120,
        dark: { backgroundColor: '#16180F', image: './assets/images/splash-icon-dark.png' },
      },
    ],
    // Caps C++ compile jobs per CMake build when OURFOLD_NINJA_JOBS is set (EAS dev builds; see the file).
    './plugins/withNativeBuildLimits',
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    eas: { projectId: EAS_PROJECT_ID },
  },
});
