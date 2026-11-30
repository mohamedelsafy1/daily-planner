// Stops the build if the mushaf text or font differs in any way from the official KFGQPC Hafs 3.0 package.
// Written independently from the extractor: it reads the original ZIP again and compares.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'

// Published at https://qurancomplex.gov.sa/fonts/hafs
const OFFICIAL_SHA256 = 'db6329e457b912e012160ec1eaa5cf15bd2116f47ea0f466a6c8951ea5f95c29'

const fail = (m) => {
  console.error('❌ فشل فحص المصحف: ' + m)
  process.exit(1)
}

function unzip(buf, name) {
  let end = buf.length - 22
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--
  if (end < 0) fail('ملف مضغوط تالف')
  let p = buf.readUInt32LE(end + 16)
  for (let i = 0; i < buf.readUInt16LE(end + 10); i++) {
    const method = buf.readUInt16LE(p + 10)
    const size = buf.readUInt32LE(p + 20)
    const n = buf.readUInt16LE(p + 28)
    const local = buf.readUInt32LE(p + 42)
    if (buf.toString('utf8', p + 46, p + 46 + n) === name) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
      const raw = buf.subarray(start, start + size)
      return method === 0 ? raw : inflateRawSync(raw)
    }
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32)
  }
  fail('الملف غير موجود: ' + name)
}

const zip = readFileSync('quran-source/hafs-3.0.zip')
if (createHash('sha256').update(zip).digest('hex') !== OFFICIAL_SHA256) fail('بصمة الملف الأصلي لا تطابق المنشورة')

if (!unzip(zip, 'hafs-3.0/KFGQPC Hafs V30.ttf').equals(readFileSync('public/quran/hafs.ttf'))) fail('الخط مختلف عن الأصل')

const xml = unzip(unzip(zip, 'hafs-3.0/KFGQPC Hafs V30.docx'), 'word/document.xml').toString('utf8')
const expected = [[]]
let line = ''
const endLine = () => {
  if (/[^ ]/.test(line)) expected.at(-1).push(line)
  line = ''
}
const decode = (s) => {
  if (s.includes('&')) fail('رمز XML غير متوقع')
  return s
}
for (const m of xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:br\b([^>]*)\/>|<\/w:p>/g)) {
  if (m[1] !== undefined) line += decode(m[1])
  else {
    endLine()
    if (m[2]?.includes('w:type="page"')) expected.push([])
  }
}
endLine()

const { pages } = JSON.parse(readFileSync('public/quran/hafs.json', 'utf8'))
if (pages.length !== 604 || expected.length !== 604) fail('عدد الصفحات ليس 604')
for (let i = 0; i < 604; i++) {
  if (pages[i].length !== expected[i].length) fail(`عدد الأسطر في صفحة ${i + 1}`)
  for (let j = 0; j < pages[i].length; j++) if (pages[i][j] !== expected[i][j]) fail(`اختلاف في صفحة ${i + 1} سطر ${j + 1}`)
}

// Verse count of every surah (Hafs).
const COUNTS = '7 286 200 176 120 165 206 75 129 109 123 111 43 52 99 128 111 110 98 135 112 78 118 64 77 227 93 88 69 60 34 30 73 54 45 83 182 88 75 85 54 53 89 59 37 35 38 29 18 45 60 49 62 55 78 96 29 22 24 13 14 11 11 18 12 12 30 52 52 44 28 28 20 56 40 31 50 40 46 42 29 19 36 25 22 17 19 26 30 20 15 21 11 8 8 19 5 8 8 11 11 8 3 9 5 4 7 3 6 3 5 4 5 6'.split(' ').map(Number)
const found = []
for (const l of pages.flat()) {
  if (l.startsWith('سُورَةُ ') && !l.includes('۝')) found.push(0)
  else
    for (const m of l.matchAll(/۝([٠-٩]+)/g)) {
      const n = Number([...m[1]].map((d) => d.charCodeAt(0) - 0x660).join(''))
      if (n !== ++found[found.length - 1]) fail(`ترقيم الآيات في سورة ${found.length}`)
    }
}
if (found.length !== 114 || found.some((n, i) => n !== COUNTS[i])) fail('عدد السور أو الآيات')
// Voice following counts words by position, so every verse must split into the same number of words in both.
// The recognizer's text is only used to follow the reader and is never displayed.
const ref = JSON.parse(readFileSync('node_modules/@tilawa/core/assets/ref-v2.json', 'utf8')).ayahs
const sizes = []
let words = 0
let basmala = false
let surah = 0
for (const l of pages.flat()) {
  if (l.startsWith('سُورَةُ ') && !l.includes('۝')) {
    basmala = ++surah !== 1 && surah !== 9
    continue
  }
  if (basmala) {
    basmala = false
    continue
  }
  for (const t of l.split(/[ \u00a0]+/)) {
    if (t.includes('۝')) {
      sizes.push(words)
      words = 0
    } else if (/[\u0621-\u064a\u0671]/.test(t)) words++
  }
}
if (sizes.length !== ref.length) fail('عدد الآيات لا يطابق مرجع التسميع')
// 15:7: the recognizer writes the first word as two (handled in src/lib/track.ts).
ref.forEach((a, i) => {
  if (a.w.length !== sizes[i] + (a.s === 15 && a.a === 7 ? 1 : 0)) fail(`ترقيم كلمات التسميع في ${a.s}:${a.a}`)
})
console.log('✅ المصحف مطابق للأصل: 604 صفحة، 114 سورة، 6236 آية، والخط مطابق')
