import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.rently.app',
  appName: 'Rently',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
