// Puts the speech model and its runtime inside the app. Every file is checked against a pinned fingerprint.
// Model: tarteel-ai/whisper-base-ar-quran (Apache-2.0), 8-bit ONNX copy published by ansar-design/quran-sathi.
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const BASE = process.env.MODEL_BASE ?? 'https://github.com/ansar-design/quran-sathi/releases/download/asr-model-v1'
const FILES = {
  'config.json': '32d938edfec32ac72796991e1a33737e5aa80f9fe3ce2fe59f7e192ab9ceab7a',
  'tokenizer.json': '239791445041e1db7e3cfabd8f04c4177ca9eeb0f2e091fbd2c36b9b7e9300eb',
  'tokenizer_config.json': 'd109d8ab73b08f4e28280015024b4d14afb3e609749d8ecb54b8fa22ff57c450',
  'preprocessor_config.json': 'a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d',
  'generation_config.json': '4d9463ac36ae01263968a5933227c9fcbbd3d42729227b35c9047e791e5ac911',
  'added_tokens.json': '5687ef031827f4c9fa3e7cbdd7fd915de0d6c7c6416463a28c63cbe1cf99a07a',
  'special_tokens_map.json': 'd5edc7d0034441a45180aae8312fea315e467252aa08e302e8b6a4d9bc943360',
  'normalizer.json': 'bf1c507dc8724ca9cf9903640dacfb69dae2f00edee4f21ceba106a7392f26dd',
  'onnx/encoder_model_quantized.onnx': '2de8db812301d347fb67d977d57f5694514903eddb14d42afd52a7c75036f856',
  'onnx/decoder_model_merged_quantized.onnx': '9a0b0b0d9fb9c2625811cc708c6681a42aea7da2512d13b6a7a6d1227aa1371f',
}

const OUT = 'public/models/quran-asr'
mkdirSync(OUT + '/onnx', { recursive: true })
for (const [name, sha] of Object.entries(FILES)) {
  const path = `${OUT}/${name}`
  const ok = (b) => createHash('sha256').update(b).digest('hex') === sha
  if (existsSync(path) && ok(readFileSync(path))) continue
  const res = await fetch(`${BASE}/${name.split('/').pop()}`)
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`)
  const body = Buffer.from(await res.arrayBuffer())
  if (!ok(body)) throw new Error(`${name}: fingerprint mismatch`)
  writeFileSync(path, body)
  console.log('downloaded', name)
}
mkdirSync('public/ort', { recursive: true })
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) copyFileSync(`node_modules/onnxruntime-web/dist/${f}`, `public/ort/${f}`)
console.log('✅ speech model ready')
