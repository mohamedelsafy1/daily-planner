import { useEffect } from 'react'
import { Mic, Square } from 'lucide-react'
import { getWorker, useListen } from '../lib/listen'
import { targets, type Status } from '../lib/track'
import type { Ayah, Token } from '../lib/mushaf'
import { arNum } from '../lib/date'

export const STATUS_STYLE: Partial<Record<Status, string>> = { ok: 'bg-sage', near: 'bg-sand', miss: 'bg-rose' }

/** Voice recitation for a run of words. Reports a grade for every word as it is reached. */
export default function Tasmee({ words, ayat, onResult, onStart }: { words: Token[]; ayat: Ayah[]; onResult: (r: Map<Token, Status>) => void; onStart?: () => void }) {
  const { state, result, error, start, stop } = useListen(onResult)
  useEffect(() => void getWorker(), [])
  const count = (s: Status) => [...result.values()].filter((x) => x === s).length
  const busy = state === 'finishing'
  return (
    <div className="space-y-2">
      <button
        onClick={() => {
          if (state === 'idle') {
            onStart?.()
            if (words.length) void start(targets(words, ayat))
          } else stop()
        }}
        disabled={busy || (state === 'idle' && !words.length)}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold disabled:opacity-50 ${state === 'idle' ? 'bg-sky' : 'bg-rose'}`}
      >
        {state === 'idle' ? <Mic size={18} /> : <Square size={16} />}
        {state === 'idle' ? 'سمّع بصوتك' : busy ? 'لحظة...' : 'إيقاف التسميع'}
      </button>
      <p role="status" className="text-center text-xs text-ink2">
        {state === 'starting'
          ? 'جارٍ التجهيز...'
          : state === 'listening' && !result.size
            ? 'أسمعك، ابدأ القراءة'
            : result.size
              ? `صحيحة ${arNum(count('ok'))} · راجعها ${arNum(count('near'))} · خطأ ${arNum(count('miss'))}`
              : 'التصحيح للحفظ فقط وقد يخطئ، ولا يشمل التشكيل ولا التجويد.'}
      </p>
      {error && <p role="alert" className="text-xs text-rose-d">{error}</p>}
      <p className="text-center text-[10px] text-ink2/70" dir="ltr">Voice following: Tilawa (tilawa.dev), model CC BY 4.0</p>
    </div>
  )
}
