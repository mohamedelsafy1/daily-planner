import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Mistakes = Record<string, { n: number; at: number }>

type Hifz = {
  page: number
  reciter: string
  repeat: number
  mistakes: Mistakes
  set: (p: Partial<Pick<Hifz, 'page' | 'reciter' | 'repeat' | 'mistakes'>>) => void
  grade: (key: string, ok: boolean) => void
}

export const useHifz = create<Hifz>()(
  persist(
    (set) => ({
      page: 1,
      reciter: 'Husary_128kbps',
      repeat: 1,
      mistakes: {},
      set: (p) => set(p),
      grade: (key, ok) =>
        set((s) => {
          const m = { ...s.mistakes }
          if (!ok) m[key] = { n: (m[key]?.n ?? 0) + 1, at: Date.now() }
          else if (m[key]) {
            if (m[key].n > 1) m[key] = { n: m[key].n - 1, at: Date.now() }
            else delete m[key]
          }
          return { mistakes: m }
        }),
    }),
    { name: 'mukhattati-hifz', version: 1 },
  ),
)
