/**
 * Turns the live events of the recitation engine into a grade per expected word.
 * The engine's own copy of the text is used only to follow the reader; the screen always shows the mushaf text.
 */
import type { EngineEvent, WordRef } from '@tilawa/core'
import type { Ayah, Token } from './mushaf'

export type Status = 'ok' | 'near' | 'miss'
export type Target = { token: Token; surah: number; ayah: number; word: number }

/**
 * Word number inside its verse, as the engine counts it. The two texts agree everywhere except 15:7,
 * where the engine counts the first mushaf word (لَوۡمَا) as two.
 */
export const engineWords = (surah: number, ayah: number, word: number) =>
  surah === 15 && ayah === 7 ? (word === 1 ? [1, 2] : [word + 1]) : [word]

/** The words to be recited: the given ones, limited to the first surah among them (one passage per take). */
export function targets(words: Token[], ayat: Ayah[]): Target[] {
  const out = words.map((token) => {
    const a = ayat[token.ayah]
    return { token, surah: a.surah, ayah: a.num, word: a.tokens.filter((t) => t.kind === 'word').indexOf(token) + 1 }
  })
  return out.filter((t) => t.surah === out[0].surah)
}

export function createTracker(list: Target[]) {
  const index = new Map<string, number>()
  list.forEach((t, i) => engineWords(t.surah, t.ayah, t.word).forEach((w) => index.set(`${t.surah}:${t.ayah}:${w}`, i)))
  const at = (r: WordRef) => index.get(`${r.surah}:${r.ayah}:${r.word}`)
  const heard = new Set<number>()
  const issues = new Map<string, { i: number; state: string; skip: boolean }>()
  let last = -1
  // Words the engine reported before it was sure of the place; counted once a later word confirms it.
  const early = new Set<number>()

  return {
    get done() {
      return last === list.length - 1
    },
    add(events: EngineEvent[]) {
      for (const e of events) {
        if (e.type === 'position' && e.state === 'locked' && e.observed[0]) {
          const { word, span } = e.observed[0]
          const end = at(word)
          if (end === undefined) continue
          // A span may begin before the first expected word (already revealed): count from the start then.
          const from = at(span.start) ?? 0
          const to = at(span.end) ?? end
          if (last < 0) for (const i of early) if (i < from) heard.add(i)
          for (let i = from; i <= to; i++) heard.add(i)
          heard.add(end)
          last = Math.max(last, end)
        } else if (e.type === 'position' && e.state === 'ambiguous' && e.observed[0]) {
          const i = at(e.observed[0].word)
          if (i !== undefined) early.add(i)
        } else if (e.type === 'checker') {
          const i = at(e.location)
          if (i !== undefined) issues.set(e.id, { i, state: e.state, skip: e.errorClass === 'skipped_passage' })
        }
      }
      const result = new Map<Token, Status>()
      const worst = new Map<number, Status>()
      for (const { i, state, skip } of issues.values()) {
        if (state === 'confirmed') {
          worst.set(i, 'miss')
          // A skipped passage is reported at its first word: the unheard words after it belong to it.
          if (skip) for (let j = i + 1; j < last && !heard.has(j); j++) worst.set(j, 'miss')
        } else if (state !== 'resolved' && worst.get(i) !== 'miss') worst.set(i, 'near')
      }
      for (let i = 0; i < list.length; i++) {
        const status = worst.get(i) ?? (i > last ? undefined : heard.has(i) ? 'ok' : 'near')
        if (status) result.set(list[i].token, status)
      }
      return result
    },
  }
}
