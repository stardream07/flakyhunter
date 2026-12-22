import { readFileSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { renderReport } from './report.mjs'
import { audit } from './audit.mjs'

const key = process.argv[2]
if (!/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(key ?? '')) throw Error('Supply a shift ID')
const dir = join('runs',key,'handover')
const read = file => readFileSync(join(dir,file),'utf8')
const json = file => JSON.parse(read(file))
const state = json('state.json')
if (state.identity.key !== key) throw Error('Shift ID mismatch')
const archived = existsSync(join(dir,'before-recovery','state.json'))
const data = audit({state,ledger:read('shift.jsonl'),morning:json('morning.json'),
  snapshot:archived ? json('before-recovery/state.json') : null,
  recovery:archived ? json('before-recovery/recovery.json') : null})
const page = renderReport(data)
const out = mkdtempSync(join(dir,'review-'))
writeFileSync(join(out,'night-log.json'),JSON.stringify(data,null,2)+'\n')
writeFileSync(join(out,'morning.html'),page)
if (process.argv[3]==='--path') {
  console.log(out)
} else {
  console.log('Original run gaps:',data.timing.gaps.length)
  if (data.recovery) console.log('Final batch recovered separately. See the report for details.')
  console.log('Verified',data.verified,'Checks',data.checks,'Tirion requests',data.tirionRequests)
  console.log('Review the export before sharing:',join(out,'night-log.json'))
  console.log('Open the report:',join(out,'morning.html'))
}
