import type { CapacitorConfig } from '@capacitor/cli'

// Memorization edition: a separate app that carries its own files (no server.url), so it installs
// beside the original and nothing here reaches people who already have the original app.
const config: CapacitorConfig = {
  appId: 'app.mukhattati.planner.hifz',
  appName: 'Daily Planner Hifz',
  webDir: 'dist',
  plugins: { FirebaseAuthentication: { skipNativeAuth: true, providers: ['google.com'] } },
}

export default config
