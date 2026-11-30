import { useHifz } from '../lib/hifz'
import { RECITERS } from '../lib/recite'
import { arNum } from '../lib/date'

export default function ReciterBar() {
  const { reciter, repeat, set } = useHifz()
  return (
    <div className="flex gap-2">
      <select aria-label="القارئ" value={reciter} onChange={(e) => set({ reciter: e.target.value })} className="min-w-0 flex-1 rounded-2xl bg-mist px-3 py-2.5 text-sm">
        {RECITERS.map((r) => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
      </select>
      <select aria-label="تكرار الآية" value={repeat} onChange={(e) => set({ repeat: Number(e.target.value) })} className="rounded-2xl bg-mist px-2 py-2.5 text-sm">
        {[1, 3, 5, 10, 20].map((n) => (
          <option key={n} value={n}>تكرار {arNum(n)}</option>
        ))}
      </select>
    </div>
  )
}
