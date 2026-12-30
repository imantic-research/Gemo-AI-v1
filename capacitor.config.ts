import type { CapacitorConfig } from '@capacitor/cli';

// Gemo AI — Android wrapper (Capacitor).
// The APK loads the live Worker (same origin for the SPA and /v1 API), so
// chat, auth and quota keep working without any extra CORS setup.
const config: CapacitorConfig = {
  appId: 'com.imanticresearch.gemo',
  appName: 'Gemo AI',
  webDir: 'dist',
  server: {
    url: 'https://gemo-chat.imanticresearch.workers.dev',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    // Tell SystemBars from the first frame that the page uses viewport-fit=cover,
    // so Android status/navigation bar insets reach CSS without a layout shift.
    SystemBars: {
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
