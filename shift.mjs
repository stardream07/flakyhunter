import { spawnSync, execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { createHash } from 'node:crypto'
import { batchCount, cadence, planOrders, timing, pilotLimit, pilotReady, totals } from './src/schedule.mjs'
import { offlineEnv, systemEnv } from './src/child-env.mjs'
import { preload } from './src/local-model.mjs'
import { workerExit } from './src/diagnostic.mjs'
import { checkOrigin } from './src/origin.mjs'
import { reviewOnlyResult } from './src/results.mjs'
import { validateReview } from './src/crew.mjs'
import { order, allowed } from './src/hunt.mjs'

const [key,...flags] = process.argv.slice(2)
const origins = flags.filter(f=>f.startsWith('--origin='))
if (!key || !/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(key) ||
    origins.length > 1 || (origins.length && flags.includes('--tirion')) ||
    flags.some(f => !['--rehearse','--tirion',...origins].includes(f))) throw Error('Choose a shift ID and valid options')
const rehearsal = flags.includes('--rehearse')
const priorRepair = origins.length ? checkOrigin('',origins[0].slice(9)) : null
const live = flags.includes('--tirion') || Boolean(priorRepair)
if (priorRepair) console.log('Validated earlier Tirion repair',priorRepair.id,
  'from 30 orders and 240 checks. Running new Omega reviews without new Tirion requests.')
if (!rehearsal && !live) throw Error('A full shift requires --tirion and a configured provider')
const pilot = live && rehearsal
const limit = pilot ? pilotLimit : rehearsal ? 2 : batchCount
if (live && process.env.TIRION_OFFLINE !== '1') throw Error('Shift requires TIRION_OFFLINE=1')
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
const revision = git('rev-parse','HEAD')
const digest = () => createHash('sha256').update(readFileSync('package-lock.json')).digest('hex')
const lock = digest()
const plan = planOrders(rehearsal)
const dir = join('runs',key,'handover')
mkdirSync(dir,{recursive:true})
const read = path => JSON.parse(readFileSync(path,'utf8'))
const stamp = () => new Date().toISOString()
const stateFile = join(dir,'state.json')
const identity = {key,revision,lock,live,rehearsal,node:process.version,priorRepair}
const resumed = existsSync(stateFile)
const state = resumed ? read(stateFile) : {identity,batches:[],started:stamp()}
if (JSON.stringify(state.identity) !== JSON.stringify(identity))
  throw Error('Shift inputs changed or handover incomplete')
function save(path,content) {
  writeFileSync(path+'.tmp',content)
  renameSync(path+'.tmp',path)
}
function checkpoint() {
  save(stateFile,JSON.stringify(state,null,2)+'\n')
  save(join(dir,'shift.jsonl'),state.batches.map(b => JSON.stringify({revision,...b})).join('\n')+'\n')
}
function clean() {
  if (git('status','--porcelain') || git('rev-parse','HEAD') !== revision || digest() !== lock)
    throw Error('Clean, locked revision required for the whole shift')
}
const id = i => key+'-b'+String(i).padStart(2,'0')
function collect(index,started,originId) {
  const load = name => read(join('runs',id(index),name+'.json'))
  const report = load('report')
  const decision = live ? load('decision') : null
  const approved = live && validateReview(decision)
  const requested = existsSync(join('runs',id(index),'requested.json'))
  const selected = existsSync(join('runs',id(index),'selection.json'))
  const selection = selected ? load('selection') : null
  const heldByTirion = approved && !originId && requested && reviewOnlyResult(load('requested'),selection)
  const deferred = live && (!approved || heldByTirion)
  if (!load('omega').state || deferred !== (report.outcome === 'deferred'))
    throw Error('Inconsistent Omega review')
  const attempts = []
  const stages = [['scout',10,1],['reproduce',5,0]]
  if (!deferred) stages.push(['verify',30,1])
  for (const [stage,count,offset] of stages) {
    for (let i=offset;i<count+offset;i++) {
      const {name,seed,started,at,checks,exitCode,verdict} = load(stage+'-'+i)
      const names = checks.map(t => t.name)
      const expected = stage === 'reproduce' && i === 4 ? ['price'] : order(seed)
      const baseline = report.before
      if (name !== stage+'-'+i || expected.join() !== names.join() || !started || !at ||
          (stage === 'scout' && seed !== plan[index][i-1]) ||
          (stage === 'reproduce' && seed !== (i % 2 ? baseline.good : baseline.bad)) ||
          (stage === 'verify' && checks.some(t=>t.pass !== true)))
        throw Error('Missing order evidence')
      attempts.push({name,seed,started,at,order:names,exitCode,verdict,
        failures:checks.filter(t=>!t.pass).map(t=>({name:t.name,actual:t.actual,expected:t.expected}))})
    }
  }
  const record = {index,started,ended:stamp(),id:id(index),decision,before:report.before,qualityGate:'pending',attempts}
  if (deferred) {
    if (report.change || report.after || (!approved && (requested || selected)) ||
        ['smith','verify','report'].some(name=>{
          const stage = load(name)
          return stage.outcome !== 'deferred' || JSON.stringify(stage.selection) !== JSON.stringify(selection)
        }) || JSON.stringify(report.decision) !== JSON.stringify(decision) ||
        ['proposal.json','declined.json','candidate','verify-1.json']
          .some(name=>existsSync(join('runs',id(index),name))))
      throw Error('Conflicting deferred review evidence')
    return {...record,outcome:'deferred',selection}
  }
  const verified = attempts.slice(-30)
  const origin = live ? (originId ? 'Tirion reuse' : 'Tirion') : 'preset'
  if (report.change.mode !== origin || report.change.patch !== allowed || report.change.reuse !== originId ||
      (origin === 'Tirion' ? !requested || selection?.status !== 0 || selection.factory !== 'isolated' ||
        JSON.stringify(report.change.selection) !== JSON.stringify(selection) : requested || selected) ||
      report.after.suite !== 'passed' || report.after.passed !== 30 || report.after.checks !== 240 ||
      verified.some(t=>t.exitCode!==0) ||
      verified.map(t=>t.seed).sort((a,b)=>a-b).join() !== [...plan[index]].sort((a,b)=>a-b).join())
    throw Error('Incomplete or inconsistent Omega evidence')
  return {...record,outcome:'verified',change:report.change,after:report.after}
}

const finished = () => state.batches.length >= limit || (pilot && pilotReady(state.batches,priorRepair))
clean()
if (live && !finished()) {
  console.log('Loading Qwen locally before the first batch (up to 3 minutes)...')
  const elapsed = await preload()
  console.log('Ollama ready in '+(elapsed/1000).toFixed(1)+' seconds.')
  if (!resumed) state.started = stamp()
}
if (resumed && !finished()) {
  state.interrupted = stamp()
  console.warn('Resuming for recovery only. Use a fresh shift ID for uninterrupted evidence.')
}
checkpoint()
let reportedGaps = 0
for (let index = state.batches.length; !finished(); index++) {
  const due = Math.max(Date.parse(state.started) + index * cadence,
    index ? Date.parse(state.batches.at(-1).started) + cadence : 0)
  if (!rehearsal && due > Date.now()) {
    console.log('Next batch',id(index),'at',new Date(due).toLocaleString(),'(local time). Waiting on schedule.')
    await wait(Math.max(0,due - Date.now()))
  }
  clean()
  const args = ['omega.mjs',id(index),'--batch='+index]
  if (rehearsal) args.push('--pilot')
  const originId = priorRepair?.id ?? state.batches.find(b=>b.change?.mode === 'Tirion')?.id
  if (live) args.push('--team',originId ? '--reuse='+originId : '--tirion')
  if (!state.active) {
    if (existsSync(join('runs',id(index)))) throw Error('Existing batch without an active checkpoint')
    state.active = {index,started:stamp()}
    checkpoint()
  }
  if (state.active.index !== index) throw Error('Unexpected active checkpoint')
  // Two 4-minute reviews, a 10-minute CLI request and time for the Vitest processes.
  const job = spawnSync(process.execPath,args,{
    env:live ? offlineEnv() : systemEnv(),stdio:'inherit',timeout:live ? 1_320_000 : 1_100_000
  })
  if (job.error || job.signal || job.status !== 0) {
    state.interrupted = stamp()
    state.active.worker = workerExit(job,existsSync(join('runs',id(index))))
    checkpoint()
    console.error('Worker stopped at batch',index+1,'Check the local handover.')
    throw Error('Batch stopped. Review '+id(index)+' before resuming. Never repeat an uncertain model call.')
  }
  clean()
  state.batches.push(collect(index,state.active.started,originId))
  delete state.active
  checkpoint()
  const progress = totals(state.batches)
  if (!rehearsal) {
    const stats = timing(state.batches)
    if (stats.clockError) console.warn('Invalid timestamp sequence. Inspect the local clock after this shift.')
    if (stats.gaps?.length > reportedGaps) {
      console.warn('Long pauses detected. Keeping all evidence and continuing. Total gaps:',stats.gaps.length)
      reportedGaps = stats.gaps.length
    }
    const minutes = Math.floor((stats.longestStretchMs ?? 0)/60000)
    console.log('Longest stretch under the local gap limit:',minutes,'minutes. Six-hour target: 360.')
  }
  console.log(stamp(),'Recorded',id(index),state.batches.at(-1).outcome,
    '|',progress.verified,'verified,',progress.deferred,'deferred,',progress.checks,'candidate checks')
}
if (finished()) {
  const stats = timing(state.batches)
  const summary = {
    ...identity,...stats,started:state.batches[0].started,ended:state.batches.at(-1).ended,
    ...totals(state.batches),pilotPassed:pilot ? pilotReady(state.batches,priorRepair) && !state.interrupted : null,
    baselineFailures:state.batches.reduce((n,b)=>n+b.before.failures,0),
    eligibleForReview:!rehearsal && !state.interrupted && stats.longEnough && pilotReady(state.batches,priorRepair),
    candidateGate:'pending',action:'Review the fixture change. Never merge automatically.'
  }
  save(join(dir,'morning.json'),JSON.stringify(summary,null,2)+'\n')
  console.log('Verified:',summary.verified,'Deferred:',summary.deferred,'Candidate checks:',summary.checks)
  console.log('Saved local summary to',join(dir,'morning.json'))
  if (pilot && !summary.pilotPassed) {
    console.error(priorRepair ? 'Reuse pilot incomplete. Two independently verified batches required.' :
      'Live pilot incomplete. Need one verified Tirion repair and a verified reuse without interruption.')
    process.exitCode=1
  }
  if (!rehearsal && !summary.eligibleForReview) {
    console.warn('All scheduled slots ended. Review timing, interruption and repair evidence in morning.json.')
    process.exitCode=1
  }
}
