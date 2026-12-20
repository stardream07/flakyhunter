// Deliberately independent of worker initialization. Never create or resume a hunt.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe } from '../src/diagnostic.mjs'

const key = process.argv[2]
if (!key || !/^[a-z0-9][a-z0-9_-]{0,45}$/i.test(key)) throw Error('Supply a batch ID ending in -b00, -b01, etc.')
const dir = join('runs',key)
if (!existsSync(dir)) throw Error('Batch folder missing. Check your ID and current directory.')
function read(name) {
  const file = join(dir,name+'.json')
  if (!existsSync(file)) return null
  try { return JSON.parse(readFileSync(file,'utf8')) }
  catch { throw Error('Unreadable '+name+' record. Keep the original batch intact.') }
}
console.log(JSON.stringify(describe(read),null,2))
