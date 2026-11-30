/** Speech recognition on the phone itself: the recording never leaves the device. */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers'

type In = { type: 'init'; base: string } | { type: 'audio'; id: number; audio: Float32Array }
let asr: Promise<AutomaticSpeechRecognitionPipeline> | undefined
let queue: Promise<unknown> = Promise.resolve()

self.onmessage = ({ data }: MessageEvent<In>) => {
  if (data.type === 'init') {
    env.allowRemoteModels = false
    env.allowLocalModels = true
    // Must be a path, not a full URL, or the library does not treat it as a local file.
    env.localModelPath = new URL('models/', data.base).pathname
    env.useBrowserCache = false // the files are already inside the app
    env.useWasmCache = false
    const wasm = env.backends.onnx.wasm!
    wasm.numThreads = 1
    wasm.wasmPaths = { mjs: data.base + 'ort/ort-wasm-simd-threaded.mjs', wasm: data.base + 'ort/ort-wasm-simd-threaded.wasm' }
    asr = pipeline('automatic-speech-recognition', 'quran-asr', { dtype: 'q8', device: 'wasm' })
    asr.then(
      () => self.postMessage({ type: 'ready' }),
      (e) => self.postMessage({ type: 'error', message: String(e) }),
    )
    return
  }
  queue = queue.then(async () => {
    try {
      const out = await (await asr!)(data.audio, { max_new_tokens: 200 })
      self.postMessage({ type: 'text', id: data.id, text: (Array.isArray(out) ? out[0] : out).text })
    } catch (e) {
      self.postMessage({ type: 'error', message: String(e) })
    }
  })
}
