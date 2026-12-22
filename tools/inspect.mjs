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
  const summary = missingBatch(key,state)
  console.log(summary.reason)
  if (summary.action) console.log(summary.action)
  process.exitCode = 1
} else {
  const summary = describe(read)
  console.log('Stage:',summary.failedStep ?? summary.lastRecordedStep,'|',summary.reason)
  console.log('Scans:',summary.scan,'Replays:',summary.replays,'Verifications:',summary.verified)
  console.log('Scout:',summary.scout,'Smith:',summary.smith)
  console.log(summary.action)
}
function read(name) {
  const file = join(dir,name+'.json')
  if (!existsSync(file)) return null
  try { return JSON.parse(readFileSync(file,'utf8')) }
  catch { throw Error('Unreadable '+name+' record. Keep the original batch intact.') }
}
