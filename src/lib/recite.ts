import { useCallback, useEffect, useRef, useState } from 'react'
import { useHifz } from './hifz'
import type { Ayah } from './mushaf'

/** Verse-by-verse recitations streamed from everyayah.com */
export const RECITERS = [
  { id: 'Husary_128kbps', name: 'محمود خليل الحصري' },
  { id: 'Husary_Muallim_128kbps', name: 'الحصري (المعلّم)' },
  { id: 'Minshawy_Murattal_128kbps', name: 'محمد صديق المنشاوي' },
  { id: 'Abdul_Basit_Murattal_64kbps', name: 'عبد الباسط عبد الصمد' },
  { id: 'Alafasy_128kbps', name: 'مشاري العفاسي' },
  { id: 'Abdurrahmaan_As-Sudais_64kbps', name: 'عبد الرحمن السديس' },
  { id: 'MaherAlMuaiqly128kbps', name: 'ماهر المعيقلي' },
]

const pad = (n: number) => String(n).padStart(3, '0')
export const audioUrl = (reciter: string, a: Pick<Ayah, 'surah' | 'num'>) =>
  `https://everyayah.com/data/${reciter}/${pad(a.surah)}${pad(a.num)}.mp3`

/** Plays a list of verses in order, repeating each one the chosen number of times. */
export function useReciter() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [current, setCurrent] = useState<Ayah>()
  const [error, setError] = useState('')

  const stop = useCallback(() => {
    const a = audio.current
    if (a) {
      a.onended = a.onerror = null
      a.pause()
    }
    setCurrent(undefined)
  }, [])

  const play = useCallback(
    (list: Ayah[]) => {
      stop()
      setError('')
      const el = (audio.current ??= new Audio())
      let i = 0
      let times = 0
      const fail = () => {
        stop()
        setError('تعذّر تشغيل التلاوة. تأكد من الإنترنت.')
      }
      const next = () => {
        const a = list[i]
        if (!a) return stop()
        setCurrent(a)
        el.src = audioUrl(useHifz.getState().reciter, a)
        el.play().catch((e) => {
          if ((e as Error).name !== 'AbortError') fail()
        })
      }
      el.onended = () => {
        if (++times >= useHifz.getState().repeat) {
          times = 0
          i++
        }
        next()
      }
      el.onerror = fail
      next()
    },
    [stop],
  )

  useEffect(() => stop, [stop])
  return { current, error, play, stop }
}
