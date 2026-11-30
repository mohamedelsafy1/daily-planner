// Puts the recitation-following model and its runtime inside the app, checked against pinned fingerprints.
// Tilawa (https://tilawa.dev) by yazinsai: code MIT, model weights CC BY 4.0. See docs/CREDITS.md.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const BASE = process.env.MODEL_BASE ?? 'https://github.com/yazinsai/tilawa/releases/download/models-v1'
const sha = (b) => createHash('sha256').update(b).digest('hex')

const model = 'public/tilawa/models/spliced-clean/1-int8/model.onnx'
const MODEL_SHA = '714e98addee73b1b8781ad7d99b6d3c745acd9116638baf4e12891f53a15af1b'
if (!existsSync(model) || sha(readFileSync(model)) !== MODEL_SHA) {
  const res = await fetch(`${BASE}/spliced-clean-1-int8.onnx`)
  if (!res.ok) throw new Error(`model: HTTP ${res.status}`)
  const body = Buffer.from(await res.arrayBuffer())
  if (sha(body) !== MODEL_SHA) throw new Error('model: fingerprint mismatch')
  mkdirSync(model.slice(0, model.lastIndexOf('/')), { recursive: true })
  writeFileSync(model, body)
  console.log('downloaded model')
}
mkdirSync('public/tilawa/reference', { recursive: true })
copyFileSync('node_modules/@tilawa/core/assets/ref-v2.json', 'public/tilawa/reference/ref-v2.json')
mkdirSync('public/ort', { recursive: true })
for (const f of ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']) copyFileSync(`node_modules/onnxruntime-web/dist/${f}`, `public/ort/${f}`)
console.log('✅ speech model ready')
