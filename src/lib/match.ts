/**
 * Compares what the speech model heard with the expected words. Only letters are compared (no vowels or tajweed).
 * Both sides are reduced to a "skeleton" so that the mushaf spelling and everyday spelling look alike.
 * The skeleton is used for comparison only; the text on screen is never changed.
 */
export function skeleton(s: string) {
  return s
    .replace(/وٰ/g, '') // الصلوٰة = الصلاة
    .replace(/ۧ/g, 'ي')
    .replace(/ۨ/g, 'ن')
    .replace(/[ءأإآاٱؤئ]/g, '') // alif and hamza are written very differently between the two spellings
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-غف-ي]/g, '')
    .replace(/(.)\1+/g, '$1')
}

export type Status = 'ok' | 'near' | 'miss' | 'wait'

// Leaving out expected letters is cheaper than ignoring heard ones, so a skipped verse shows up as skipped.
const SKIP = 2
const OTHER = 3

/** Aligns the heard letters with the start of the expected letters and grades each word reached so far. */
export function matchWords(expected: string[], heard: string): Status[] {
  const words = expected.map(skeleton)
  const e: string[] = []
  const owner: number[] = []
  words.forEach((w, i) => {
    for (const c of w) {
      e.push(c)
      owner.push(i)
    }
  })
  const h = [...heard.split(/\s+/).map(skeleton).join('')]
  const n = e.length
  const m = h.length
  const status: Status[] = words.map(() => 'wait')
  if (!n || !m) return status

  const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = 0; i <= n; i++) d[i][0] = i * SKIP
  for (let j = 0; j <= m; j++) d[0][j] = j * OTHER
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j - 1] + (e[i - 1] === h[j - 1] ? 0 : OTHER), d[i - 1][j] + SKIP, d[i][j - 1] + OTHER)

  // The reader may stop anywhere: take the cheapest end point in the expected text.
  let end = 0
  for (let i = 1; i <= n; i++) if (d[i][m] < d[end][m]) end = i

  const hit = new Array<number>(words.length).fill(0)
  let last = -1
  for (let i = end, j = m; i > 0 && j > 0; ) {
    const same = e[i - 1] === h[j - 1]
    if (d[i][j] === d[i - 1][j - 1] + (same ? 0 : OTHER)) {
      if (same) {
        hit[owner[i - 1]]++
        last = Math.max(last, owner[i - 1])
      }
      i--
      j--
    } else if (d[i][j] === d[i - 1][j] + SKIP) i--
    else j--
  }
  for (let w = 0; w <= last; w++) {
    const r = words[w].length ? hit[w] / words[w].length : 1
    status[w] = r === 1 ? 'ok' : r >= 0.6 ? 'near' : 'miss'
  }
  return status
}
