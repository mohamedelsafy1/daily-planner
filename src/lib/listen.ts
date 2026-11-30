import { useCallback, useEffect, useRef, useState } from 'react'
import type { Token } from './mushaf'
import { createTracker, type Status, type Target } from './track'
import type { ToWorker } from './tasmee.worker'

let worker: Worker | undefined
let ready = false
const send = (w: Worker, m: ToWorker, transfer: Transferable[] = []) => w.postMessage(m, transfer)

/** Loads the engine ahead of time so recording can start at once. */
export function getWorker() {
  if (!worker) {
    worker = new Worker(new URL('./tasmee.worker.ts', import.meta.url), { type: 'module' })
    ready = false
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'ready') ready = true
    })
    send(worker, { type: 'init', base: new URL('./', document.baseURI).href })
  }
  return worker
}

export type ListenState = 'idle' | 'starting' | 'listening' | 'finishing'

/** Streams the microphone to the engine; words are graded while the reader is still reciting. */
export function useListen(onResult: (r: Map<Token, Status>) => void) {
  const [state, setState] = useState<ListenState>('idle')
  const [result, setResult] = useState<Map<Token, Status>>(new Map())
  const [error, setError] = useState('')
  const session = useRef<{ stop: () => void; cancel: () => void } | null>(null)
  const report = useRef(onResult)
  report.current = onResult

  const start = useCallback(async (list: Target[]) => {
    if (session.current || !list.length) return
    setError('')
    setResult(new Map())
    setState('starting')
    const id = Date.now()
    let stream: MediaStream | undefined
    let ctx: AudioContext | undefined
    let over = false
    let autoStop: ReturnType<typeof setTimeout> | undefined
    const closeMic = () => {
      clearTimeout(autoStop)
      stream?.getTracks().forEach((t) => t.stop())
      if (ctx && ctx.state !== 'closed') void ctx.close()
    }
    const mine = { stop: () => end(), cancel: () => end() }
    const end = () => {
      over = true
      closeMic()
      if (session.current === mine) session.current = null
    }
    session.current = mine
    try {
      // Echo cancellation and noise suppression distort recitation more than they help.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true } })
      if (over) return closeMic()
      ctx = new AudioContext()
      await ctx.resume()
    } catch {
      end()
      setState('idle')
      setError('تعذّر فتح المايك. اسمح للتطبيق باستخدام الميكروفون من إعدادات الهاتف.')
      return
    }

    const w = getWorker()
    const tracker = createTracker(list)
    let stopped = false
    const close = () => {
      end()
      w.removeEventListener('message', onMessage)
    }
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === 'ready') {
        if (!stopped) setState('listening')
      } else if (data.type === 'event' && data.id === id) {
        const next = tracker.add([data.event])
        if (!next.size) return
        setResult(next)
        report.current(next)
        // Finished the passage: give the last word a moment, then stop by itself.
        if (tracker.done && !autoStop && !stopped) autoStop = setTimeout(mine.stop, 2500)
      } else if (data.type === 'done' && data.id === id) {
        close()
        setState('idle')
      } else if (data.type === 'error') {
        console.error(data.message)
        close()
        w.terminate()
        worker = undefined
        setState('idle')
        setError('تعذّر تشغيل التعرف على الصوت على هذا الجهاز.')
      }
    }
    w.addEventListener('message', onMessage)
    send(w, {
      type: 'start',
      id,
      surah: list[0].surah,
      fromAyah: list[0].ayah,
      toAyah: list[list.length - 1].ayah,
    })

    let parts: Float32Array[] = []
    let length = 0
    const rate = ctx.sampleRate
    const flush = () => {
      if (!length) return
      const samples = new Float32Array(length)
      let at = 0
      for (const p of parts) {
        samples.set(p, at)
        at += p.length
      }
      parts = []
      length = 0
      send(w, { type: 'audio', id, samples, rate }, [samples.buffer])
    }
    const node = ctx.createScriptProcessor(2048, 1, 1)
    node.onaudioprocess = (e) => {
      if (stopped || over) return
      const chunk = e.inputBuffer.getChannelData(0).slice()
      parts.push(chunk)
      length += chunk.length
      if (length >= rate / 10) flush()
    }
    ctx.createMediaStreamSource(stream).connect(node)
    node.connect(ctx.destination)
    setState(ready ? 'listening' : 'starting')

    mine.stop = () => {
      if (stopped) return
      flush()
      stopped = true
      closeMic()
      setState('finishing')
      send(w, { type: 'stop', id })
    }
    mine.cancel = () => {
      send(w, { type: 'cancel', id })
      close()
    }
  }, [])

  const stop = useCallback(() => session.current?.stop(), [])
  useEffect(() => () => session.current?.cancel(), [])
  return { state, result, error, start, stop }
}
