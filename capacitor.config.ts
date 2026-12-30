import type { CapacitorConfig } from '@capacitor/cli';

// Gemo — Android wrapper (Capacitor).
// The APK loads the phone Worker (gemo-ai-app — same origin for the SPA and
// /v1 API), so chat, auth and quota keep working without any extra CORS setup.
// The web Worker gemo-chat belongs to repo GemoAI1 and is never used here.
const config: CapacitorConfig = {
  appId: 'com.imanticresearch.gemo',
  appName: 'Gemo',
  webDir: 'dist',
  server: {
    url: 'https://gemo-ai-app.imanticresearch.workers.dev',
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
