// Prepares the files an installed app downloads to update itself: each file once, named by its fingerprint,
// plus latest.json listing which file goes where.
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const build = Number(process.env.BUILD_NUMBER)
if (!Number.isInteger(build) || build < 1) throw new Error('BUILD_NUMBER is required')
const base = process.env.UPDATE_BASE ?? 'https://github.com/mohamedelsafy1/daily-planner/releases/download/hifz-web'
const native = Number(readFileSync('src/lib/update.ts', 'utf8').match(/export const NATIVE = (\d+)/)[1])

rmSync('update', { recursive: true, force: true })
mkdirSync('update/files', { recursive: true })
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => {
    const path = join(e.parentPath, e.name)
    const hash = createHash('sha256').update(readFileSync(path)).digest('hex')
    copyFileSync(path, `update/files/${hash}`)
    return { file_name: relative('dist', path).split(sep).join('/'), file_hash: hash, download_url: `${base}/${hash}` }
  })
writeFileSync('update/latest.json', JSON.stringify({ build, native, files }))
console.log(`✅ update ${build}: ${files.length} files`)
