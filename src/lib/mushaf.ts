import { useEffect, useState } from 'react'
import { arNum } from './date'

/** The text is shown exactly as in the official file: it is only split at spaces, never rewritten. */
export type Token = { text: string; kind: 'word' | 'sym' | 'end' | 'sep'; ayah: number }
export type Line = { type: 'header' | 'basmala' | 'text'; surah: number; raw: string; tokens: Token[] }
export type Ayah = { surah: number; num: number; page: number; tokens: Token[] }
export type Surah = { n: number; name: string; page: number; first: number; count: number }
export type Mushaf = { pages: Line[][]; ayat: Ayah[]; surahs: Surah[] }

export const FONT = 'KFGQPC Hafs'
const END = '۝'
const LETTER = /[ء-يٱ]/

export function parse(raw: string[][]): Mushaf {
  const ayat: Ayah[] = []
  const surahs: Surah[] = []
  let open: Token[] = []
  let basmala = false
  const pages = raw.map((lines, p) =>
    lines.map((text): Line => {
      if (text.startsWith('سُورَةُ ') && !text.includes(END)) {
        const n = surahs.length + 1
        surahs.push({ n, // Label for menus only: the app's UI font has no Uthmani sukun. The page itself shows the header untouched.
          name: text.slice('سُورَةُ '.length).trim().replace(/\u06e1/g, '\u0652'), page: p + 1, first: ayat.length, count: 0 })
        basmala = n !== 1 && n !== 9
        return { type: 'header', surah: n, raw: text, tokens: [] }
      }
      const surah = surahs.length
      if (basmala) {
        basmala = false
        return { type: 'basmala', surah, raw: text, tokens: [] }
      }
      const tokens = text
        .split(/([  ]+)/)
        .filter(Boolean)
        .map((t): Token => {
          const kind = /^[  ]+$/.test(t) ? 'sep' : t.includes(END) ? 'end' : LETTER.test(t) ? 'word' : 'sym'
          const token: Token = { text: t, kind, ayah: ayat.length }
          if (kind !== 'sep') open.push(token)
          if (kind === 'end') {
            const s = surahs[surah - 1]
            const first = open.find((x) => x.kind === 'word')
            ayat.push({ surah, num: ++s.count, page: first ? pageOf.get(first) ?? p + 1 : p + 1, tokens: open })
            open = []
          } else if (kind === 'word') pageOf.set(token, p + 1)
          return token
        })
      return { type: 'text', surah, raw: text, tokens }
    }),
  )
  return { pages, ayat, surahs }
}
const pageOf = new WeakMap<Token, number>()

let cache: Promise<Mushaf> | undefined
function load() {
  cache ??= (async () => {
    const font = new FontFace(FONT, 'url(quran/hafs.ttf)')
    const [res] = await Promise.all([fetch('quran/hafs.json'), font.load()])
    if (!res.ok) throw new Error('mushaf ' + res.status)
    document.fonts.add(font)
    return parse((await res.json()).pages)
  })().catch((e) => {
    cache = undefined
    throw e
  })
  return cache
}

export function useMushaf() {
  const [data, setData] = useState<Mushaf>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setError(false)
    load().then(setData, () => setError(true))
  }, [attempt])
  return { data, error, retry: () => setAttempt((n) => n + 1) }
}

export const ayahKey = (a: Ayah) => `${a.surah}:${a.num}`
export const ayahLabel = (m: Mushaf, a: Ayah) => `${m.surahs[a.surah - 1].name} - آية ${arNum(a.num)}`
