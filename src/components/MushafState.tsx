import { ChevronRight } from 'lucide-react'
import { back } from '../lib/router'

export function PageHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 px-1">
      <button aria-label="رجوع" onClick={back} className="grid size-9 place-items-center rounded-full bg-white">
        <ChevronRight size={18} />
      </button>
      <h1 className="text-xl font-semibold">{title}</h1>
    </div>
  )
}

export function MushafState({ error, retry }: { error: boolean; retry: () => void }) {
  return (
    <div className="rounded-[24px] bg-white p-6 text-center text-sm text-ink2">
      {error ? (
        <button onClick={retry} className="underline">تعذّر تحميل المصحف. إعادة المحاولة</button>
      ) : (
        'جارٍ تحميل المصحف...'
      )}
    </div>
  )
}
