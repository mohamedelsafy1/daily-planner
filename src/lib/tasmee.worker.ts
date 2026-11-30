/** Follows the recitation on the phone itself: the audio never leaves the device. */
import { createTilawa } from '@tilawa/core/web'
import type { ModelStorage, Tilawa, TilawaSession } from '@tilawa/core'

export type ToWorker =
  | { type: 'init'; base: string }
  | { type: 'start'; id: number; surah: number; fromAyah: number; toAyah: number }
  | { type: 'audio'; id: number; samples: Float32Array; rate: number }
  | { type: 'stop' | 'cancel'; id: number }

// The files are already inside the app: keep no second copy.
const noCopy: ModelStorage = { get: async () => null, put: async () => {}, delete: async () => {}, keys: async () => [] }
let engine: Promise<Tilawa> | undefined
let current: { id: number; session: TilawaSession } | undefined
let queue: Promise<unknown> = Promise.resolve()
const fail = (e: unknown) => self.postMessage({ type: 'error', message: String(e) })

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'init') {
    engine = createTilawa({
      assetBase: data.base + 'tilawa/',
      wasmPaths: data.base + 'ort/',
      tier: 'full',
      providers: ['wasm'],
      storage: noCopy,
    })
    engine.then(() => self.postMessage({ type: 'ready' }), fail)
    return
  }
  queue = queue
    .then(async () => {
      const tilawa = await engine!
      if (data.type === 'start') {
        current?.session.dispose()
        const session = tilawa.startMemorization(
          { surah: data.surah, fromAyah: data.fromAyah, toAyah: data.toAyah },
          { confirm: { after: 'next-word' } },
        )
        current = { id: data.id, session }
        session.subscribe((event) => self.postMessage({ type: 'event', id: data.id, event }))
        return
      }
      if (current?.id !== data.id) return
      const { session } = current
      if (data.type === 'audio') {
        session.pushAudio(data.samples, data.rate).catch((e) => current?.session === session && fail(e))
      } else if (data.type === 'stop') {
        await session.end()
        self.postMessage({ type: 'done', id: data.id })
        session.dispose()
        current = undefined
      } else {
        current = undefined
        session.dispose()
      }
    })
    .catch(fail)
}
