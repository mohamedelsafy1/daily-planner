import { Capacitor } from '@capacitor/core'
import { applyNow, BUILD, checkForUpdate, useUpdate, type UpdateStatus } from '../lib/update'
import { arNum } from '../lib/date'

const TEXT: Record<UpdateStatus, string> = {
  idle: 'التحديثات تنزل تلقائيًا عند توفر الإنترنت.',
  checking: 'جارٍ البحث عن تحديث...',
  downloading: 'جارٍ تنزيل التحديث...',
  current: 'معك أحدث نسخة.',
  ready: 'التحديث جاهز، وسيعمل عند إغلاق التطبيق وفتحه من جديد.',
  apk: 'يوجد تحديث يحتاج تثبيت نسخة جديدة من التطبيق.',
  failed: 'تعذّر تشغيل آخر تحديث، فبقيت النسخة السابقة.',
  offline: 'تعذّر الوصول للتحديثات الآن.',
}

export default function UpdateCard() {
  const status = useUpdate((s) => s.status)
  if (!Capacitor.isNativePlatform()) return null
  const busy = status === 'checking' || status === 'downloading'
  return (
    <section className="rounded-[28px] border border-line bg-white p-4">
      <h2 className="text-[15px] font-semibold">تحديث التطبيق</h2>
      <p className="mt-1 text-xs text-ink2">رقم النسخة: {arNum(BUILD)}</p>
      <p role="status" className="mt-1 text-xs text-ink2">{TEXT[status]}</p>
      <button
        onClick={status === 'ready' ? applyNow : () => void checkForUpdate()}
        disabled={busy}
        className="mt-3 w-full rounded-2xl bg-mist py-3 text-sm disabled:opacity-50"
      >
        {status === 'ready' ? 'طبّق التحديث الآن' : 'ابحث عن تحديث'}
      </button>
    </section>
  )
}
