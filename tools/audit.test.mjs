import { test } from 'node:test'
import assert from 'node:assert/strict'
import { order, run, allowed } from '../src/hunt.mjs'
import { planOrders, cadence } from '../src/schedule.mjs'
import { readFileSync } from 'node:fs'
import { matchesWindow, rebuild } from '../docs/export-draft.mjs'
import { getScene, scenes, summarize } from '../docs/demo.mjs'
import { matchedFailures, renderReport } from './report.mjs'
import { audit, intervals, firstSixHours } from './audit.mjs'

const stamp = n => new Date(n).toISOString()

test('gaps within a batch break the local timing window without combining disjoint spans',()=>{
  const marks = Array.from({length:29},(_,i)=>stamp(i*cadence+(i<14 ? 0 : 2700000)))
  const report = intervals(marks)
  assert.equal(report.gaps[0].ms,3600000)
  assert.equal(report.sixHoursWithinThreshold,false)
  assert.equal(intervals(Array.from({length:25},(_,i)=>stamp(i*cadence))).sixHoursWithinThreshold,true)
  assert.throws(()=>intervals([stamp(2),stamp(1)]))
})

// In-memory test data only. No records are written or published.
function sample() {
  const priorRepair = {id:'private-pilot-b00',checks:240,contract:'factory-word-v3'}
  const identity = {priorRepair,key:'example',live:true,rehearsal:false,revision:'a'.repeat(40)}
  const batches = planOrders().map((seeds,index)=>{
    const offset = index*cadence+(index>=18 ? 2700000 : 0)
    const time = n=>stamp(offset+n+(index===27 ? 7200000 : 0))
    const scan = seeds.slice(0,10).map(seed=>run(seed))
    const bad = scan.find(a=>!a.pass).seed,good = scan.find(a=>a.pass).seed
    const before = {bad,good,failures:scan.filter(a=>!a.pass).length}
    const attempts = [...seeds.slice(0,10),bad,good,bad,good,bad,...seeds].map((seed,i)=>{
      const pass = i>=14 || run(seed).pass
      return {seed,name:i<10?'scout-'+(i+1):i<15?'reproduce-'+(i-10):'verify-'+(i-14),
        started:time(2*i+1),at:time(2*i+2),order:i===14?['price']:order(seed),
        exitCode:pass?0:1,verdict:pass?'pass':'fail',
        failures:pass?[]:[{name:'price',expected:10000,actual:8000}]}
    })
    return {index,id:'example-b'+String(index).padStart(2,'0'),started:stamp(offset),ended:time(100),before,attempts,outcome:'verified',
      after:{passed:30,checks:240,suite:'passed'},change:{mode:'Tirion reuse',reuse:priorRepair.id,patch:allowed},
      decision:{accepted:true,scout:'coupon-before-price',smith:'fresh-cart',extra:'private details'}}
  })
  const interrupted = stamp(27*cadence+3000000)
  const state = {identity,batches,interrupted}
  const snapshot = {identity,batches:batches.slice(0,-1),interrupted,active:{index:27}}
  const recovery = {before:{interrupted,revision:identity.revision,spanMs:26*cadence+2700100,checks:6480},
    checks:6720,recoveryStarted:stamp(27*cadence+9900000),recoveryEnded:batches.at(-1).ended}
  const ledger = batches.map(b=>JSON.stringify({revision:identity.revision,...b})).join('\n')
  const morning = {...identity,completed:28,deferred:0,tirionRepairs:0,reuseVerified:true,candidateGate:'pending',verified:28,checks:6720,orders:840,tirionRequests:0,
    baselineFailures:batches.reduce((n,b)=>n+b.before.failures,0),eligibleForReview:false}
  return {state,ledger,morning,snapshot,recovery}
}
test('the recovery never extends the original interval and arbitrary inputs stay private',()=>{
  const data = sample()
  const result = audit(data)
  assert.equal(result.checks,6720)
  assert.equal(result.timing.end,data.snapshot.batches.at(-1).ended)
  assert.equal(result.rows.at(-1).start,data.recovery.recoveryStarted)
  assert.equal(result.timing.sixHoursWithinThreshold,false)
  const review = result.firstSixHours
  assert.equal(review.reachedCutoff,true)
  assert.equal(review.end,stamp(24*cadence))
  assert.equal(review.verified,21)
  assert.equal(review.checks,5040)
  assert.equal(review.gapsOverThreshold,1)
  assert.equal(review.hours.reduce((n,h)=>n+h.attempts,0),21*45)
  assert.equal(JSON.stringify(result).includes('private details'),false)
  assert.throws(()=>audit({...data,ledger:''}))
  assert.throws(()=>audit({...data,snapshot:null}))
  assert.throws(()=>audit({...data,morning:{...data.morning,checks:0}}))
})

test('static report carries the recovery disclosure and leaves private fields out',()=>{
  const html = renderReport(audit(sample()))
  assert.equal(html.includes('Batch 28 was verified separately'),true)
  assert.equal(html.includes('private details'),false)
  assert.equal(html.includes('night-log.json'),true)
  assert.equal(html.includes('<script'),false)
  assert.equal(html.includes('6,720'),true)
  assert.equal(html.includes('280 baseline orders'),true)
  assert.equal(html.includes('143 of 143 failed'),true)
  assert.equal(html.includes('137 of 137 passed'),true)
  assert.equal(html.includes('Retrospective check'),true)
  assert.equal(html.includes('First six hours'),true)
  assert.equal(html.includes('05:30:00 – 11:30:00 IST'),true)
})

test('reconciles both seeds and rejects contradictory observations even with the same totals',()=>{
  const data = sample()
  const original = JSON.stringify(data)
  const review = audit(data)
  assert.equal(JSON.stringify(data),original)
  for (const {index,replay} of review.rows) {
    const {bad,good} = data.state.batches[index].before
    assert.deepEqual(replay,{suspect:'price',predecessor:'coupon',bad,good})
  }
  // Swap a later pass and failure. Keep the first seeds, aggregate counts and ledger consistent.
  const attempts = data.state.batches[0].attempts.slice(0,10)
  const later = attempts.slice(1+Math.max(attempts.findIndex(a=>a.verdict==='pass'),
    attempts.findIndex(a=>a.verdict==='fail')))
  const pass = later.find(a=>a.verdict==='pass')
  const fail = later.find(a=>a.verdict==='fail')
  for (const k of ['failures','verdict','exitCode']) [pass[k],fail[k]] = [fail[k],pass[k]]
  const {revision} = data.state.identity
  data.ledger = data.state.batches.map(b=>JSON.stringify({revision,...b})).join('\n')
  assert.throws(()=>audit(data),/Scout disagreement/)
})

function ledgerFor(data) {
  const {revision} = data.state.identity
  return data.state.batches.map(b=>JSON.stringify({revision,...b})).join('\n')
}

test('private repair IDs stay local and fabricated calls, origins and gate claims fail',()=>{
  const data = sample()
  assert.equal(JSON.stringify(audit(data)).includes('private-pilot'),false)
  for (const change of [{tirionRequests:1},{tirionRepairs:1},{candidateGate:'OK'}])
    assert.throws(()=>audit({...data,morning:{...data.morning,...change}}),/handover|gate status/)
  data.state.batches[4].change.reuse='another-b00'
  assert.throws(()=>audit({...data,ledger:ledgerFor(data)}),/origin mismatch/)
})

test('a live first choice must agree with subsequent reuse and local timing',()=>{
  const data = sample()
  const {state,morning} = data
  delete state.interrupted
  data.snapshot = data.recovery = null
  state.identity.priorRepair = null
  const first = state.batches[0]
  first.change = {mode:'Tirion',patch:allowed,selection:{status:0,factory:'isolated',contract:'factory-word-v3'}}
  for (const row of state.batches.slice(1)) row.change.reuse = first.id
  Object.assign(morning,{priorRepair:null,tirionRequests:1,tirionRepairs:1})
  data.ledger = ledgerFor(data)
  assert.equal(audit(data).tirionRequests,1)
  assert.throws(()=>audit({...data,morning:{...morning,eligibleForReview:true}}),/review or gate/)
  first.change.selection.factory = 'leaking'
  assert.throws(()=>audit({...data,ledger:ledgerFor(data)}),/original Tirion choice/)
})

test('a deferred agent decision contributes no orders, checks or model requests',()=>{
  const data = sample()
  const batch = data.state.batches.at(-1)
  delete batch.change
  delete batch.after
  batch.outcome = 'deferred'
  batch.attempts = batch.attempts.slice(0,15)
  batch.decision = {scout:'uncertain',smith:'abstain',accepted:false}
  Object.assign(data.morning,{deferred:1,verified:27,orders:810,checks:6480})
  data.recovery.checks = 6480
  data.ledger = ledgerFor(data)
  const result = audit(data)
  assert.equal(result.checks,6480)
  assert.equal(result.tirionRequests,0)
  assert.equal(result.rows.at(-1).checks,0)
  batch.selection = {contract:'factory-word-v3',factory:'abstain',status:0}
  assert.throws(()=>audit({...data,ledger:ledgerFor(data)}),/deferred request/)
})

test('an hour boundary counts once, incomplete work earns no checks and short runs stay short',()=>{
  const hour = 3600000
  const row = (end,events) => ({end:stamp(end),events:events.map(t=>({ended:stamp(t)})),
    outcome:'verified',checks:240})
  const rows = [row(hour,[hour]),row(6*hour+1,[hour+1,6*hour,6*hour+1])]
  const review = firstSixHours(rows,intervals([stamp(0),stamp(hour),stamp(6*hour+1)]))
  assert.deepEqual(review.hours.map(h=>h.attempts),[1,1,0,0,0,1])
  assert.equal(review.verified,1)
  assert.equal(review.checks,240)
  assert.equal(review.gapsOverThreshold,2)
  const partial = firstSixHours(rows.slice(0,1),intervals([stamp(0),stamp(hour)]))
  assert.equal(partial.reachedCutoff,false)
  assert.equal(partial.hours.length,1)
  assert.equal(partial.end,stamp(hour))
})

test('the full shift wins over a pilot sharing its revision, regardless of listing order',()=>{
  const saved={revision:'same',timing:{start:'A',end:'B'},rows:Array(28)}
  const full={revision:'same',key:'full',started:'A',ended:'B',completed:28,live:true,rehearsal:false}
  const pilot={...full,key:'pilot',rehearsal:true,completed:2}
  for(const candidates of [[full,pilot],[pilot,full]]) {
    const match=candidates.filter(h=>matchesWindow(h,h.key,saved))
    assert.deepEqual(match,[full])
  }
  for(const changed of [{started:'C'},{ended:'C'},{completed:27},{live:false},{rehearsal:true},
    {key:'other'},{revision:'other'}]) assert.equal(matchesWindow({...full,...changed},'full',saved),false)
})

test('paired totals exclude deferred work and require the same seed and order',()=>{
  const failed={seed:7,order:['coupon','price'],pass:false}
  const events=[failed,...Array(14).fill({pass:true}),{...failed,pass:true}]
  const verified={outcome:'verified',events}
  assert.equal(matchedFailures([verified,{outcome:'deferred',events}]),1)
  for(const change of [{seed:8},{order:['price','coupon']},{pass:false}]) {
    events[15]={...failed,pass:true,...change}
    assert.throws(()=>matchedFailures([verified]),/same-order/)
  }
})

test('an old demo supplies data only, never its old scripts, controls or report',()=>{
  // Synthetic in-memory inputs. No saved run is read or written.
  const {state,morning}=sample()
  state.interrupted=null
  state.identity.revision='a6cca3f8496a80c6e1446ed1a817e23c4dc54973'
  morning.revision=state.identity.revision
  morning.eligibleForReview=true
  state.batches.forEach((batch,i)=>{
    const at=ms=>stamp(Date.UTC(2026,11,22,1)+i*cadence+ms)
    batch.started=at(0)
    batch.ended=at(120000)
    batch.attempts.forEach((event,j)=>{
      event.started=at(j*2000+100)
      event.at=at(j*2000+1200)
    })
  })
  const ledger=state.batches.map(b=>JSON.stringify({revision:morning.revision,...b})).join('\n')
  const data=audit({state,morning,ledger})
  const saved=JSON.parse(JSON.stringify(data))
  const app=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const summary=summarize(data,['00:00:01.000','00:00:02.000','00:00:30.000'])
  const previous='old-ui-marker\nplayer('+JSON.stringify(summary)+')\n</script>'
  const files=rebuild(app,data,saved,previous)
  const studio=files['studio.html']
  assert.ok(studio.includes(getScene(app)))
  assert.ok(studio.includes('id="resolution"'))
  assert.ok(!studio.includes('old-ui-marker'))
  assert.ok(!studio.includes('autoExport()'))
  assert.ok(files['render.html'].includes('autoExport()'))
  assert.ok(files['index.html'].includes('href="morning.html"'))
  assert.ok(files['morning.html'].includes('143 of 143 failures passed on replay'))
  assert.deepEqual(JSON.parse(files['night-log.json']),saved)
  assert.equal(scenes(summary).reduce((sum,card)=>sum+card[0],0),120)
  assert.throws(()=>rebuild(app,data,{...saved,checks:0},previous),/original audited shift/)
  assert.throws(()=>rebuild(app,data,saved,previous.replace('00:00:01.000','invalid')),/timestamps/)
  assert.throws(()=>rebuild(app,data,saved,previous.replace('"minutes":407','"minutes":17')),/different run/)
})
