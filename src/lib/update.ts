/**
 * Self-update for the installed app: new screens and fixes arrive without installing a new APK.
 * Only changed files are downloaded; they are verified by fingerprint and applied the next time the app is reopened.
 * A version that fails to start is rolled back automatically. Saved data is not touched.
 */
import { create } from 'zustand'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { CapacitorUpdater } from '@capgo/capacitor-updater'

declare const __BUILD__: number
export const BUILD = __BUILD__
/** Raise this when a change needs new native code: older installs then ask for a new APK instead. */
export const NATIVE = 1
const LATEST = 'https://github.com/mohamedelsafy1/daily-planner/releases/download/hifz-web/latest.json'

type Latest = { build: number; native: number; files: { file_name: string; file_hash: string; download_url: string }[] }
export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'current' | 'ready' | 'apk' | 'failed' | 'offline'

export const useUpdate = create<{ status: UpdateStatus; id?: string }>(() => ({ status: 'idle' }))

let running = false
export async function checkForUpdate() {
  if (running || !Capacitor.isNativePlatform()) return
  running = true
  const set = (status: UpdateStatus, id?: string) => useUpdate.setState({ status, id })
  try {
    set('checking')
    const res = await CapacitorHttp.get({ url: LATEST, headers: { 'Cache-Control': 'no-cache' }, connectTimeout: 15000, readTimeout: 15000 })
    if (res.status !== 200) throw new Error('update ' + res.status)
    const latest: Latest = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    if (latest.build <= BUILD) return set('current')
    if (latest.native !== NATIVE) return set('apk')
    const version = `1.0.${latest.build}`
    const { bundles } = await CapacitorUpdater.list()
    let bundle = bundles.find((b) => b.version === version)
    if (bundle?.status === 'error') return set('failed')
    if (!bundle || (bundle.status !== 'pending' && bundle.status !== 'success')) {
      set('downloading')
      bundle = await CapacitorUpdater.download({ url: LATEST, version, manifest: latest.files })
    }
    await CapacitorUpdater.next({ id: bundle.id })
    set('ready', bundle.id)
  } catch (e) {
    console.warn(e)
    set('offline')
  } finally {
    running = false
  }
}

export const applyNow = () => {
  const { id } = useUpdate.getState()
  if (id) void CapacitorUpdater.set({ id })
}

export function initUpdates() {
  if (!Capacitor.isNativePlatform()) return
  // Tells the updater this version started correctly; without it the previous version is restored.
  void CapacitorUpdater.notifyAppReady()
  let last = Date.now()
  void checkForUpdate()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < 60 * 60 * 1000) return
    last = Date.now()
    void checkForUpdate()
  })
}
