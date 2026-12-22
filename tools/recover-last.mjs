// Standalone so an older, revision-locked checkout can run this from stdin.
// Read-only by default. Only recover an absent last folder for a known reuse shift.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [key,option,...extra] = process.argv.slice(2)
if (!/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(key ?? '') || extra.length ||
    (option !== undefined && option !== '--recover')) throw Error('Expected SHIFT_ID [--recover]')
const dir = join('runs',key,'handover')
const statePath = join(dir,'state.json')
const ledgerPath = join(dir,'shift.jsonl')
const read = path => readFileSync(path,'utf8')
const originalState = read(statePath)
const originalLedger = read(ledgerPath)
const state = JSON.parse(originalState)
const {identity,batches,active,interrupted} = state
const prior = identity.priorRepair
const last = key+'-b27'
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
const digest = () => createHash('sha256').update(readFileSync('package-lock.json')).digest('hex')
function guard() {
  if (identity.key !== key || identity.live !== true || identity.rehearsal !== false ||
      !/^[a-z0-9][a-z0-9_-]{0,30}-b\d{2}$/i.test(prior?.id ?? '') ||
      batches.length !== 27 || active?.index !== 27 || !Number.isFinite(Date.parse(interrupted)) ||
      !Number.isFinite(Date.parse(active.started)) || Date.parse(interrupted) < Date.parse(active.started))
    throw Error('Need a stopped 27-batch verification shift with an active final slot and a saved source.')
  if (git('rev-parse','HEAD') !== identity.revision || process.version !== identity.node ||
      git('status','--porcelain') || digest() !== identity.lock)
    throw Error('Keep the original clean checkout, Node version and lockfile for recovery.')
  if (read(statePath) !== originalState || read(ledgerPath) !== originalLedger ||
      existsSync(join(dir,'morning.json')) ||
      readdirSync('runs').some(name=>name.toLowerCase() === last.toLowerCase()))
    throw Error('Evidence changed or batch folder present. Inspect before doing anything else.')
}
guard()
const local = file => import(pathToFileURL(resolve('src',file)).href)
const {checkOrigin} = await local('origin.mjs')
const {planOrders,cadence} = await local('schedule.mjs')
const {order,allowed} = await local('hunt.mjs')
if (JSON.stringify(checkOrigin('',prior.id)) !== JSON.stringify(prior))
  throw Error('Saved repair evidence changed.')
const plan = planOrders()
const ledger = originalLedger.trim().split('\n')
if (ledger.length !== batches.length) throw Error('Ledger length mismatch')
const timeline = []
let previous = Date.parse(batches[0].started)
let largestGapMs = 0
function mark(at) {
  const ms = Date.parse(at)
  if (!Number.isFinite(ms) || ms < previous) throw Error('Invalid timestamp sequence')
  largestGapMs = Math.max(largestGapMs,ms-previous)
  previous = ms
}
for (const [index,b] of batches.entries()) {
  const id = key+'-b'+String(index).padStart(2,'0')
  if (b.index !== index || b.id !== id || b.outcome !== 'verified' || b.decision?.accepted !== true ||
      b.change?.mode !== 'Tirion reuse' || b.change.reuse !== prior.id || b.change.patch !== allowed ||
      b.after?.passed !== 30 || b.after.checks !== 240 || b.after.suite !== 'passed' ||
      b.attempts.length !== 45 || ledger[index] !== JSON.stringify({revision:identity.revision,...b}))
    throw Error('Inconsistent checkpoint or ledger at '+id)
  mark(b.started)
  const seeds = new Set(plan[index])
  for (const [i,a] of b.attempts.entries()) {
    mark(a.started)
    mark(a.at)
    if (i >= 15 && (a.name !== 'verify-'+(i-14) || !seeds.delete(a.seed) ||
        a.order.join() !== order(a.seed).join() || a.exitCode !== 0 ||
        a.verdict !== 'pass' || a.failures.length !== 0)) throw Error('Invalid verification at '+id)
  }
  mark(b.ended)
  timeline.push({index,started:b.started,ended:b.ended,checks:b.after.checks})
}
const spanMs = previous - Date.parse(batches[0].started)
const before = {revision:identity.revision,verified:timeline.length,checks:timeline.reduce((n,b)=>n+b.checks,0),
  started:batches[0].started,lastVerified:batches.at(-1).ended,
  spanMs,largestGapMs,largestGapMinutes:Number((largestGapMs/60000).toFixed(2)),gapOver17Minutes:largestGapMs>cadence+120000,interrupted,missingBatch:last,
  eligibleForReview:false,candidateGate:'pending'}
console.log('Original interrupted shift. Verified batches:',timeline.length,'Checks:',before.checks)
if (option === '--recover') {
  const archive = join(dir,'before-recovery')
  if (existsSync(archive)) throw Error('Recovery already started. Preserve the backup and inspect the shift.')
  guard()
  mkdirSync(archive)
  const save = (name,data) => writeFileSync(join(archive,name),data,{flag:'wx'})
  save('state.json',originalState)
  save('shift.jsonl',originalLedger)
  save('timeline.json',JSON.stringify({...before,timeline},null,2)+'\n')
  if (read(join(archive,'state.json')) !== originalState || read(join(archive,'shift.jsonl')) !== originalLedger)
    throw Error('Backup verification failed. No worker launched.')
  guard()
  const started = new Date().toISOString()
  console.log('Original evidence saved in',archive,'Starting only',last)
  const job = spawnSync(process.execPath,['shift.mjs',key,'--origin='+prior.id],{
    stdio:'inherit',env:{...process.env,TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',
      OLLAMA_HOST:'127.0.0.1:11434',TIRION_SETTINGS_PATH:resolve('tools','local.toml')}
  })
  // The original runner intentionally exits 1 even after successful recovery.
  const summaryPath = join(dir,'morning.json')
  if (job.error || job.signal || job.status !== 1 || !existsSync(summaryPath))
    throw Error('Recovery incomplete. Keep the backup and review the worker output. Do not repeat automatically.')
  const after = JSON.parse(read(statePath))
  const summary = JSON.parse(read(summaryPath))
  const final = after.batches.at(-1)
  if (after.active || after.batches.length !== 28 || final.id !== last ||
      JSON.stringify(after.batches.slice(0,27)) !== JSON.stringify(batches) ||
      JSON.stringify(after.identity) !== JSON.stringify(identity) || summary.completed !== 28 ||
      summary.key !== key || summary.revision !== identity.revision || summary.eligibleForReview !== false ||
      summary.tirionRequests !== 0 || !after.interrupted ||
      !['verified','deferred'].includes(final.outcome) ||
      summary.verified !== (final.outcome === 'verified' ? 28 : 27) || summary.checks !== summary.verified*240)
    throw Error('Recovery result needs manual inspection.')
  const result = {before,recoveryStarted:started,recoveryEnded:final.ended,finalBatch:final.outcome,
    verified:summary.verified,checks:summary.checks,eligibleForReview:false,
    note:'Recovered separately. The original shift was interrupted.'}
  save('recovery.json',JSON.stringify(result,null,2)+'\n')
  console.log('Recovery recorded separately. The original shift remains interrupted.')
}
