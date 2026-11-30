// The recognition library emits a second copy of its runtime that the app never loads (it uses dist/ort).
import { readdirSync, rmSync } from 'node:fs'
for (const f of readdirSync('dist/assets')) if (/^ort-wasm.*\.(wasm|mjs)$/.test(f)) rmSync(`dist/assets/${f}`)
