import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Eye, EyeOff, Play, Square } from 'lucide-react'
import ReciterBar from '../components/ReciterBar'
import Tasmee, { STATUS_STYLE } from '../components/Tasmee'
import type { Status } from '../lib/track'
import { arNum } from '../lib/date'
import { useHifz } from '../lib/hifz'
import { ayahLabel, FONT, useMushaf, type Line, type Mushaf as Data, type Token } from '../lib/mushaf'
import { useReciter } from '../lib/recite'
import { MushafState, PageHeader } from '../components/MushafState'

function PageText({ lines, hidden, shown, heard, active, onWord }: { lines: Line[]; hidden: boolean; shown: Set<Token>; heard: Map<Token, Status>; active?: number; onWord: (t: Token) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState<{ size: number; widths: number[] }>({ size: 18, widths: [] })

  // Size the font so the longest printed line fills the screen: the mushaf's own line breaks are kept.
  useLayoutEffect(() => {
    const measure = () => {
      const el = box.current
      const ctx = document.createElement('canvas').getContext('2d')
      if (!el || !ctx) return
      ctx.font = `100px "${FONT}"`
      const w = lines.map((l) => (l.type === 'header' ? 0 : ctx.measureText(l.raw.trim()).width))
      const max = Math.max(...w, 1)
      setFit({ size: Math.min(34, ((el.clientWidth - 4) * 100) / max), widths: w.map((x) => x / max) })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [lines])

  return (
    <div ref={box} dir="rtl" lang="ar" style={{ fontFamily: `"${FONT}"`, fontSize: fit.size }} className="leading-[2.05]">
      {lines.map((l, i) => {
        if (l.type === 'header') return <p key={i} data-line className="my-1 rounded-xl bg-sand text-center">{l.raw}</p>
        if (l.type === 'basmala') return <p key={i} data-line className="whitespace-nowrap text-center">{l.raw}</p>
        const full = (fit.widths[i] ?? 0) > 0.8
        return (
          <p key={i} data-line className="whitespace-nowrap" style={{ textAlign: full ? 'justify' : 'center', textAlignLast: full ? 'justify' : 'center' }}>
            {l.tokens.map((t, j) => {
              if (t.kind === 'sep') return t.text
              const covered = hidden && t.kind === 'word' && !shown.has(t)
              return (
                <span
                  key={j}
                  onClick={() => onWord(t)}
                  data-hidden={covered || undefined}
                  className={`rounded-md ${covered ? 'select-none bg-line text-transparent' : hidden ? STATUS_STYLE[heard.get(t)!] ?? '' : active === t.ayah ? 'bg-sage' : ''}`}
                >
                  {t.text}
                </span>
              )
            })}
          </p>
        )
      })}
    </div>
  )
}

function Reader({ data }: { data: Data }) {
  const { page, set } = useHifz()
  const [hidden, setHidden] = useState(false)
  const [shown, setShown] = useState<Set<Token>>(new Set())
  const [picked, setPicked] = useState<number>()
  const [heard, setHeard] = useState<Map<Token, Status>>(new Map())
  const [round, setRound] = useState(0)
  const clear = () => {
    setShown(new Set())
    setHeard(new Map())
    setRound((n) => n + 1) // also stops any recording
  }
  const { current, error, play, stop } = useReciter()
  const lines = data.pages[page - 1]
  const words = useMemo(() => lines.flatMap((l) => l.tokens.filter((t) => t.kind === 'word')), [lines])
  const onPage = useMemo(() => [...new Set(words.map((t) => t.ayah))], [words])
  const playing = current ? data.ayat.indexOf(current) : undefined
  const touch = useRef<{ x: number; y: number } | null>(null)

  const turn = (n: number) => {
    const next = Math.max(1, Math.min(604, Math.round(n) || page))
    if (next === page) return
    stop()
    clear()
    setPicked(undefined)
    set({ page: next })
  }
  // While reciting, follow the reader onto the next page.
  useEffect(() => {
    if (current && playing !== undefined && !onPage.includes(playing)) set({ page: current.page })
  }, [current, playing, onPage, set])

  const nextHidden = words.find((t) => !shown.has(t))
  const reveal = (list: Token[]) => setShown((s) => new Set([...s, ...list]))
  const surah = data.surahs[lines.find((l) => l.surah > 0)!.surah - 1]
  const start = picked ?? onPage[0]

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <select aria-label="السورة" value={surah.n} onChange={(e) => turn(data.surahs[Number(e.target.value) - 1].page)} className="min-w-0 flex-1 rounded-2xl bg-white px-3 py-2.5 text-sm">
          {data.surahs.map((s) => (
            <option key={s.n} value={s.n}>{arNum(s.n)}. {s.name}</option>
          ))}
        </select>
        <button
          aria-pressed={hidden}
          onClick={() => {
            setHidden(!hidden)
            clear()
            stop()
          }}
          className={`flex items-center gap-1.5 rounded-2xl px-4 text-sm ${hidden ? 'bg-ink text-white' : 'bg-white'}`}
        >
          {hidden ? <EyeOff size={16} /> : <Eye size={16} />} {hidden ? 'مخفي' : 'إخفاء'}
        </button>
      </div>

      <div
        className="-mx-2 rounded-[24px] border border-line bg-white px-2 py-3"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const s = touch.current
          if (!s) return
          const dx = e.changedTouches[0].clientX - s.x
          if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(e.changedTouches[0].clientY - s.y)) turn(page + (dx > 0 ? 1 : -1))
        }}
      >
        <PageText lines={lines} hidden={hidden} shown={shown} heard={heard} active={playing ?? picked} onWord={(t) => (hidden ? reveal([t]) : setPicked(t.ayah))} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <button aria-label="الصفحة السابقة" onClick={() => turn(page - 1)} disabled={page === 1} className="grid size-11 place-items-center rounded-2xl bg-white disabled:opacity-30">
          <ChevronRight size={20} />
        </button>
        <label className="flex items-center gap-2 text-sm text-ink2">
          صفحة
          <input
            key={page}
            defaultValue={page}
            inputMode="numeric"
            aria-label="رقم الصفحة"
            onBlur={(e) => turn(Number(e.target.value.replace(/\D/g, '')))}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="w-16 rounded-xl bg-white py-2 text-center tabular-nums"
          />
        </label>
        <button aria-label="الصفحة التالية" onClick={() => turn(page + 1)} disabled={page === 604} className="grid size-11 place-items-center rounded-2xl bg-white disabled:opacity-30">
          <ChevronLeft size={20} />
        </button>
      </div>

      {hidden ? (
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => nextHidden && reveal([nextHidden])} className="rounded-2xl bg-ink py-3 text-sm text-white">كلمة</button>
          <button onClick={() => nextHidden && reveal(words.filter((t) => t.ayah === nextHidden.ayah))} className="rounded-2xl bg-ink py-3 text-sm text-white">آية</button>
          <button onClick={clear} className="rounded-2xl bg-white py-3 text-sm">إخفاء الكل</button>
        </div>
      ) : null}
      {hidden && (
        // Recites from the first word still hidden to the end of that surah on this page.
        <Tasmee
          key={`${page}:${round}`}
          words={words.filter((t) => !shown.has(t))}
          ayat={data.ayat}
          onStart={stop}
          onResult={(r) => {
            setHeard((h) => new Map([...h, ...r]))
            reveal([...r.keys()])
          }}
        />
      )}

      <div className="space-y-2 rounded-[24px] border border-line bg-white p-3">
        <ReciterBar />
        <button
          onClick={() => (current ? stop() : play(data.ayat.slice(start, onPage[onPage.length - 1] + 1)))}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sage py-3 text-sm font-semibold"
        >
          {current ? <Square size={16} /> : <Play size={16} />}
          {current ? `إيقاف (${ayahLabel(data, current)})` : picked === undefined ? 'استمع للصفحة' : `استمع من ${ayahLabel(data, data.ayat[picked])}`}
        </button>
        {error && <p role="alert" className="text-xs text-rose-d">{error}</p>}
        {!hidden && <p className="text-center text-[11px] text-ink2">اضغط على أي آية لتبدأ الاستماع منها.</p>}
      </div>
    </div>
  )
}

export default function Mushaf() {
  const m = useMushaf()
  return (
    <div className="space-y-2">
      <PageHeader title="المصحف" />
      {m.data ? <Reader data={m.data} /> : <MushafState error={m.error} retry={m.retry} />}
    </div>
  )
}
