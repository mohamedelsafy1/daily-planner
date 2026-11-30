import { useEffect, useMemo, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { useListen } from '../lib/listen'
import { matchWords, type Status } from '../lib/match'
import type { Token } from '../lib/mushaf'
import { arNum } from '../lib/date'

export const STATUS_STYLE: Partial<Record<Status, string>> = { ok: 'bg-sage', near: 'bg-sand', miss: 'bg-rose' }

/** Voice recitation for a run of words. Reports a grade for every word reached. */
export default function Tasmee({ words, onResult, onStart }: { words: Token[]; onResult: (r: Map<Token, Status>) => void; onStart?: () => void }) {
  // The words are fixed at the moment recording starts.
  const { state, heard, error, start, stop } = useListen()
  const [expected, setExpected] = useState<Token[]>([])
  const result = useMemo(() => matchWords(expected.map((t) => t.text), heard), [expected, heard])
  useEffect(() => {
    const r = new Map<Token, Status>()
    result.forEach((s, i) => s !== 'wait' && r.set(expected[i], s))
    if (r.size) onResult(r)
  }, [result]) // eslint-disable-line react-hooks/exhaustive-deps

  const count = (s: Status) => result.filter((x) => x === s).length
  const busy = state === 'finishing'
  return (
    <div className="space-y-2">
      <button
        onClick={() => {
          if (state === 'idle') {
            onStart?.()
            setExpected(words)
            void start()
          } else stop()
        }}
        disabled={busy}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold ${state === 'idle' ? 'bg-sky' : 'bg-rose'}`}
      >
        {state === 'idle' ? <Mic size={18} /> : <Square size={16} />}
        {state === 'idle' ? 'سمّع بصوتك' : busy ? 'جارٍ إنهاء التصحيح...' : 'إنهاء التسميع'}
      </button>
      <p role="status" className="text-center text-xs text-ink2">
        {state === 'starting'
          ? 'جارٍ تجهيز المصحّح... ابدأ بعد ظهور «أسمعك»'
          : state === 'listening'
            ? 'أسمعك، اقرأ وتوقف لحظة عند الوقف'
            : heard
              ? `صحيحة ${arNum(count('ok'))} · راجعها ${arNum(count('near'))} · خطأ ${arNum(count('miss'))}`
              : 'التصحيح للكلمات فقط وقد يخطئ، ولا يشمل التشكيل ولا التجويد.'}
      </p>
      {error && <p role="alert" className="text-xs text-rose-d">{error}</p>}
    </div>
  )
}
