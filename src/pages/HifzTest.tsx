import { useState } from 'react'
import { Check, Play, Square, X } from 'lucide-react'
import ReciterBar from '../components/ReciterBar'
import Tasmee, { STATUS_STYLE } from '../components/Tasmee'
import type { Status } from '../lib/track'
import { MushafState, PageHeader } from '../components/MushafState'
import { arNum } from '../lib/date'
import { useHifz } from '../lib/hifz'
import { ayahKey, ayahLabel, FONT, useMushaf, type Ayah, type Mushaf, type Token } from '../lib/mushaf'
import { useReciter } from '../lib/recite'

type Scope = 'surah' | 'pages' | 'mistakes'
type Question = { prompt?: Ayah; answers: Ayah[]; id: number }

const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** A random starting point inside the chosen range; the answers never cross into another surah. */
function makeQuestion(m: Mushaf, pool: number[], howMany: number, fromMistakes: boolean, last?: string): Question | null {
  const fresh = pool.filter((i) => ayahKey(m.ayat[i]) !== last)
  const i = pickOne(fresh.length ? fresh : pool)
  if (i === undefined) return null
  // For a past mistake, show the verse before it and ask for the mistaken one.
  const first = fromMistakes ? i : i + 1
  const surah = m.ayat[first].surah
  const prev = m.ayat[first - 1]
  return {
    prompt: prev?.surah === surah ? prev : undefined,
    answers: m.ayat.slice(first, first + howMany).filter((a) => a.surah === surah),
    id: Date.now(),
  }
}

function Verse({ a, shown, heard, onWord }: { a: Ayah; shown?: Set<Token>; heard?: Map<Token, Status>; onWord?: (t: Token) => void }) {
  return (
    <p dir="rtl" lang="ar" style={{ fontFamily: `"${FONT}"` }} className="text-[23px] leading-[2.2]">
      {a.tokens.map((t, i) => {
        const covered = !!shown && t.kind === 'word' && !shown.has(t)
        return (
          <span key={i}>
            {i > 0 && (t.kind === 'end' ? ' ' : ' ')}
            <span onClick={() => onWord?.(t)} data-hidden={covered || undefined} className={`rounded-md ${covered ? 'select-none bg-line text-transparent' : STATUS_STYLE[heard?.get(t)!] ?? ''}`}>
              {t.text}
            </span>
          </span>
        )
      })}
    </p>
  )
}

function Card({ data, q, onNext }: { data: Mushaf; q: Question; onNext: () => void }) {
  const [shown, setShown] = useState<Set<Token>>(new Set())
  const [marks, setMarks] = useState<Record<string, boolean>>({})
  const [heard, setHeard] = useState<Map<Token, Status>>(new Map())
  const grade = useHifz((s) => s.grade)
  const { current, error, play, stop } = useReciter()
  const words = q.answers.flatMap((a) => a.tokens.filter((t) => t.kind === 'word'))
  const next = words.find((t) => !shown.has(t))
  const reveal = (list: Token[]) => setShown((s) => new Set([...s, ...list]))
  const nextAyah = q.answers.find((a) => a.tokens.includes(next!))

  return (
    <div className="space-y-3">
      <section className="rounded-[28px] bg-sand p-4">
        {q.prompt ? (
          <>
            <p className="text-xs text-ink2">{ayahLabel(data, q.prompt)} — أكمل بعدها</p>
            <Verse a={q.prompt} />
          </>
        ) : (
          <p className="text-sm">اقرأ من أول سورة {data.surahs[q.answers[0].surah - 1].name}</p>
        )}
      </section>

      {q.answers.map((a) => {
        const done = a.tokens.every((t) => t.kind !== 'word' || shown.has(t))
        const key = ayahKey(a)
        return (
          <section key={key} className="rounded-[28px] border border-line bg-white p-4">
            <p className="text-xs text-ink2">{ayahLabel(data, a)}</p>
            <Verse a={a} shown={shown} heard={heard} onWord={(t) => reveal([t])} />
            {done &&
              (key in marks ? (
                <p className="text-xs text-ink2">{marks[key] ? 'سُجّلت: صحيحة' : 'سُجّلت في أخطائك للمراجعة'}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {([true, false] as const).map((ok) => (
                    <button
                      key={String(ok)}
                      onClick={() => {
                        grade(key, ok)
                        setMarks((m) => ({ ...m, [key]: ok }))
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-2xl py-3 text-sm ${ok ? 'bg-sage' : 'bg-rose'}`}
                    >
                      {ok ? <Check size={16} /> : <X size={16} />} {ok ? 'قلتها صح' : 'غلطت'}
                    </button>
                  ))}
                </div>
              ))}
          </section>
        )
      })}

      <Tasmee
        words={words}
        ayat={data.ayat}
        onStart={() => {
          stop()
          if (!heard.size) return
          // A second attempt starts clean.
          setHeard(new Map())
          setShown(new Set())
        }}
        onResult={(r) => {
          setHeard(r)
          reveal([...r.keys()])
        }}
      />

      {next ? (
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => reveal([next])} className="rounded-2xl bg-ink py-3 text-sm text-white">أظهر كلمة</button>
          <button onClick={() => reveal(nextAyah!.tokens)} className="rounded-2xl bg-ink py-3 text-sm text-white">أظهر الآية</button>
        </div>
      ) : null}
      <button onClick={() => (current ? stop() : play(q.answers))} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm">
        {current ? <Square size={16} /> : <Play size={16} />} {current ? 'إيقاف' : 'استمع للإجابة'}
      </button>
      <ReciterBar />
      {error && <p role="alert" className="text-xs text-rose-d">{error}</p>}
      <button onClick={onNext} className="w-full rounded-2xl bg-sage py-3.5 text-sm font-semibold">سؤال جديد</button>
    </div>
  )
}

function Test({ data }: { data: Mushaf }) {
  const mistakes = useHifz((s) => s.mistakes)
  const page = useHifz((s) => s.page)
  const [scope, setScope] = useState<Scope>('surah')
  const [surah, setSurah] = useState(() => data.pages[page - 1].find((l) => l.surah > 0)!.surah)
  const [from, setFrom] = useState(String(page))
  const [to, setTo] = useState(String(page))
  const [howMany, setHowMany] = useState(1)
  const [q, setQ] = useState<Question | null>(null)
  const [msg, setMsg] = useState('')
  const count = Object.keys(mistakes).length

  const pool = () => {
    const all = data.ayat.map((_, i) => i)
    if (scope === 'mistakes') {
      const m = useHifz.getState().mistakes
      return all.filter((i) => ayahKey(data.ayat[i]) in m)
    }
    const lo = Math.min(Number(from), Number(to))
    const hi = Math.max(Number(from), Number(to))
    // i is the shown verse, so it needs a following verse in the same surah.
    return all.filter((i) => {
      const a = data.ayat[i]
      const n = data.ayat[i + 1]
      if (n?.surah !== a.surah) return false
      return scope === 'surah' ? a.surah === surah : a.page >= lo && a.page <= hi
    })
  }
  const ask = () => {
    const last = q ? ayahKey(scope === 'mistakes' ? q.answers[0] : q.prompt ?? q.answers[0]) : undefined
    const next = makeQuestion(data, pool(), howMany, scope === 'mistakes', last)
    setQ(next)
    setMsg(next ? '' : scope === 'mistakes' ? 'لا توجد أخطاء للمراجعة' : 'اختر نطاقًا صحيحًا (الصفحات من ١ إلى ٦٠٤)')
    window.scrollTo(0, 0)
  }

  if (q)
    return (
      <>
        <button onClick={() => setQ(null)} className="px-1 text-sm text-ink2 underline">تغيير نطاق الاختبار</button>
        <Card key={q.id} data={data} q={q} onNext={ask} />
      </>
    )

  const choice = (on: boolean) => `rounded-2xl py-3 text-sm ${on ? 'bg-ink text-white' : 'bg-mist'}`
  return (
    <section className="space-y-3 rounded-[28px] border border-line bg-white p-4">
      <p className="text-sm text-ink2">تظهر لك آية، تقرأ ما بعدها من حفظك، ثم تكشف الإجابة وتقيّم نفسك.</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="نطاق الاختبار">
        {([['surah', 'سورة'], ['pages', 'صفحات'], ['mistakes', `أخطائي (${arNum(count)})`]] as const).map(([k, l]) => (
          <button key={k} aria-pressed={scope === k} onClick={() => setScope(k)} className={choice(scope === k)}>{l}</button>
        ))}
      </div>
      {scope === 'surah' && (
        <select aria-label="السورة" value={surah} onChange={(e) => setSurah(Number(e.target.value))} className="w-full rounded-2xl bg-mist px-3 py-3 text-sm">
          {data.surahs.map((s) => (
            <option key={s.n} value={s.n}>{arNum(s.n)}. {s.name}</option>
          ))}
        </select>
      )}
      {scope === 'pages' && (
        <div className="flex items-center gap-2 text-sm">
          {([['من صفحة', from, setFrom], ['إلى', to, setTo]] as const).map(([l, v, f]) => (
            <label key={l} className="flex flex-1 items-center gap-2">
              {l}
              <input value={v} inputMode="numeric" onChange={(e) => f(e.target.value.replace(/\D/g, ''))} className="min-w-0 flex-1 rounded-2xl bg-mist py-3 text-center" />
            </label>
          ))}
        </div>
      )}
      <p className="text-sm">عدد الآيات المطلوبة</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="عدد الآيات">
        {[1, 3, 5].map((n) => (
          <button key={n} aria-pressed={howMany === n} onClick={() => setHowMany(n)} className={choice(howMany === n)}>{arNum(n)}</button>
        ))}
      </div>
      <button onClick={ask} className="w-full rounded-2xl bg-sage py-3.5 text-[15px] font-semibold">ابدأ الاختبار</button>
      {msg && <p role="status" className="text-xs text-ink2">{msg}</p>}
    </section>
  )
}

export default function HifzTest() {
  const m = useMushaf()
  return (
    <div className="space-y-3">
      <PageHeader title="اختبر حفظك" />
      {m.data ? <Test data={m.data} /> : <MushafState error={m.error} retry={m.retry} />}
    </div>
  )
}
