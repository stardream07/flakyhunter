// Deliberately independent of worker initialization. Never create or resume a hunt.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, missingBatch } from '../src/diagnostic.mjs'

const key = process.argv[2]
if (!key || !/^[a-z0-9][a-z0-9_-]{0,45}$/i.test(key)) throw Error('Supply a batch ID ending in -b00, -b01, etc.')
const dir = join('runs',key)
if (!existsSync(dir)) {
  const shift = key.replace(/-b\d{2}$/,'')
  const file = join('runs',shift,'handover','state.json')
  let state
  if (shift !== key && existsSync(file)) {
    try { state = JSON.parse(readFileSync(file,'utf8')) }
    catch { console.error('Cannot read the shift checkpoint. Preserve the original files.') }
  }
  console.log(JSON.stringify(missingBatch(key,state),null,2))
  process.exitCode = 1
} else {
  console.log(JSON.stringify(describe(read),null,2))
}
function read(name) {
  const file = join(dir,name+'.json')
  if (!existsSync(file)) return null
  try { return JSON.parse(readFileSync(file,'utf8')) }
  catch { throw Error('Unreadable '+name+' record. Keep the original batch intact.') }
}
