import { useCallback, useEffect, useRef, useState } from 'react'

const RATE = 16000
const FRAME = 1600 // 0.1 s

let worker: Worker | undefined
let ready = false
function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./asr.worker.ts', import.meta.url), { type: 'module' })
    worker.postMessage({ type: 'init', base: new URL('./', document.baseURI).href })
    ready = false
  }
  return worker
}

export type ListenState = 'idle' | 'starting' | 'listening' | 'finishing'

/**
 * Records the microphone, cuts the recording at pauses, and recognises each piece in order,
 * so the words appear while the reader is still reciting.
 */
export function useListen() {
  const [state, setState] = useState<ListenState>('idle')
  const [heard, setHeard] = useState('')
  const [error, setError] = useState('')
  const session = useRef<{ stop: () => void; cancel: () => void } | null>(null)

  const start = useCallback(async () => {
    if (session.current) return
    setError('')
    setHeard('')
    setState('starting')
    let stream: MediaStream | undefined
    let ctx: AudioContext | undefined
    let dead = false
    const closeMic = () => {
      stream?.getTracks().forEach((t) => t.stop())
      if (ctx && ctx.state !== 'closed') void ctx.close()
    }
    const cancel = () => {
      dead = true
      closeMic()
      session.current = null
    }
    session.current = { stop: cancel, cancel }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
      if (dead) return closeMic()
      ctx = new AudioContext({ sampleRate: RATE })
      await ctx.resume()
    } catch {
      cancel()
      setState('idle')
      setError('تعذّر فتح المايك. اسمح للتطبيق باستخدام الميكروفون من إعدادات الهاتف.')
      return
    }

    const w = getWorker()
    let sent = 0
    let done = 0
    let stopped = false
    const texts: string[] = []
    const finish = () => {
      if (stopped && done === sent) {
        session.current = null
        setState('idle')
      }
    }
    w.onmessage = ({ data }) => {
      if (data.type === 'ready') ready = true
      if (dead) return
      if (data.type === 'ready') {
        if (!stopped) setState('listening')
      } else if (data.type === 'text') {
        // Replies to an earlier session carry ids we did not send in this one.
        if (!ids.has(data.id)) return
        texts[ids.get(data.id)!] = data.text
        done++
        setHeard(texts.join(' '))
        finish()
      } else {
        console.error(data.message)
        cancel()
        w.terminate()
        worker = undefined
        setState('idle')
        setError('تعذّر تشغيل التعرف على الصوت على هذا الجهاز.')
      }
    }
    const ids = new Map<number, number>()

    let chunks: Float32Array[] = []
    let pending: number[] = []
    let length = 0
    let voiced = 0
    let silent = 0
    let noise = 0.004
    const flush = () => {
      if (voiced >= 3) {
        const audio = new Float32Array(length)
        let at = 0
        for (const c of chunks) {
          audio.set(c, at)
          at += c.length
        }
        const id = Date.now() * 100 + (sent % 100)
        ids.set(id, sent++)
        w.postMessage({ type: 'audio', id, audio }, [audio.buffer])
      }
      chunks = []
      length = voiced = silent = 0
    }
    const frame = (f: Float32Array) => {
      let sum = 0
      for (const v of f) sum += v * v
      const level = Math.sqrt(sum / f.length)
      const speech = level > Math.max(0.008, noise * 3)
      if (!speech) noise = noise * 0.95 + level * 0.05
      chunks.push(f)
      length += f.length
      if (speech) {
        voiced++
        silent = 0
      } else silent++
      // Keep only a short lead-in while nobody is speaking.
      if (!voiced && chunks.length > 3) length -= chunks.shift()!.length
      const seconds = length / RATE
      // The model learned from single verses and may stop after the first one it hears, so cut at every
      // short pause; after 8 s accept an even shorter one; never let a piece grow past 20 s.
      if (voiced && ((silent >= 4 && seconds >= 2) || (silent >= 2 && seconds >= 8) || seconds >= 20)) flush()
    }

    const node = ctx.createScriptProcessor(4096, 1, 1)
    node.onaudioprocess = (e) => {
      if (stopped || dead) return
      pending.push(...e.inputBuffer.getChannelData(0))
      while (pending.length >= FRAME) frame(Float32Array.from(pending.splice(0, FRAME)))
    }
    ctx.createMediaStreamSource(stream).connect(node)
    node.connect(ctx.destination)
    setState(ready ? 'listening' : 'starting')

    session.current = {
      cancel,
      stop: () => {
        if (stopped) return
        if (pending.length) frame(Float32Array.from(pending))
        pending = []
        stopped = true
        closeMic()
        flush()
        setState('finishing')
        finish()
      },
    }
  }, [])

  const stop = useCallback(() => session.current?.stop(), [])
  useEffect(() => () => session.current?.cancel(), [])
  return { state, heard, error, start, stop }
}
