import { reviewOnlyResult } from '../src/results.mjs'
import { selectReplay } from '../src/select-replay.mjs'
import { order, allowed } from '../src/hunt.mjs'
import { batchCount, minDuration, intervals, timestamp, planOrders, pilotReady, timing as checkTiming, totals } from '../src/schedule.mjs'

function requireEvidence(ok,message) {
  if (!ok) throw Error('Cannot reconcile evidence. '+message)
}

export { intervals }

function cleanAttempt(a,i,b,pool) {
  const scan = i < 10
  const verify = i >= 15
  const name = scan ? 'scout-'+(i+1) : verify ? 'verify-'+(i-14) : 'reproduce-'+(i-10)
  const seed = a.seed
  const expected = i===14 ? ['price'] : order(seed)
  const pass = a.verdict === 'pass'
  const bad = a.failures?.[0]
  requireEvidence(a.name === name && Array.isArray(a.order) && a.order.length === expected.length &&
    expected.every((test,j)=>a.order[j] === test) && a.exitCode === (pass?0:1) &&
    (pass ? a.failures.length === 0 : a.verdict === 'fail' && a.failures.length === 1 &&
      bad.name === 'price' && bad.expected === 10000 && bad.actual === 8000),name+' observations')
  if (verify) requireEvidence(pass && pool.delete(seed),'Duplicate, failed or unexpected verification order')
  if (!scan && !verify) requireEvidence(seed === (i%2 ? b.before.good : b.before.bad) &&
    pass === (i===14 || i%2===1),'Replay order or result')
  // Construct the public record from known values only. No CLI text, paths or free-form errors.
  return {name,seed,started:a.started,ended:a.at,order:expected,pass}
}

function cleanBatch(b,index,plan,start,marks) {
  const verified = b.outcome === 'verified'
  requireEvidence(b.index === index && (verified || b.outcome === 'deferred') &&
    b.attempts.length === (verified ? 45 : 15),'Missing batch or attempts at '+index)
  marks.push(start)
  const pool = new Set(plan)
  const events = b.attempts.map((a,i)=>{
    marks.push(a.started,a.at)
    return cleanAttempt(a,i,b,pool)
  })
  marks.push(b.ended)
  const scan = events.slice(0,10)
  const failures = scan.filter(a=>!a.pass)
  requireEvidence(scan.every((a,i)=>a.seed===plan[i]) && failures.length===b.before.failures &&
    failures[0]?.seed===b.before.bad && scan.find(a=>a.pass)?.seed===b.before.good,'Baseline mismatch')
  // Run today's selector on the saved baseline alone. Keep historical decisions separate.
  const observations = b.attempts.slice(0,10).map(({seed,order,failures})=>({
    seed,checks:order.map(name=>({name,pass:!failures.some(f=>f.name===name)}))
  }))
  const replay = selectReplay(observations)
  requireEvidence(replay?.suspect==='price' && replay.predecessor==='coupon' &&
    replay.bad===b.before.bad && replay.good===b.before.good,'Scout disagreement at batch '+(index+1))
  if (verified) requireEvidence(!pool.size && b.decision?.accepted === true &&
    b.decision.scout === 'coupon-before-price' && b.decision.smith === 'fresh-cart' &&
    b.after?.passed===30 && b.after.checks===240 && b.after.suite==='passed' &&
    b.change?.patch===allowed && ['Tirion','Tirion reuse'].includes(b.change.mode),'Unverified change')
  else requireEvidence(!b.change && !b.after,'Inconsistent deferred record')
  return {index,start,end:b.ended,failures:failures.length,outcome:b.outcome,replay,
    mode:verified ? b.change.mode : null,checks:verified ? 240 : 0,events}
}

function checkDeferral({decision:d,selection},origin) {
  requireEvidence(['coupon-before-price','price-before-coupon','uncertain'].includes(d?.scout) &&
    ['fresh-cart','abstain'].includes(d.smith) &&
    d.accepted===(d.scout==='coupon-before-price' && d.smith==='fresh-cart'),'Invalid deferred decision')
  const request = {mode:'tirion',contract:'factory-word-v3'}
  requireEvidence(d.accepted ? !origin && reviewOnlyResult(request,selection) : !selection,
    'Invalid deferred request')
}

// Reconcile the private repair chain without copying IDs or agent output to the export.
function checkHandoffs(identity,batches,morning,recovered) {
  const prior = identity.priorRepair
  if (prior != null) requireEvidence(typeof prior.id==='string' &&
    /^[a-z0-9][a-z0-9_-]{0,30}-b\d{2}$/i.test(prior.id) && prior.checks===240 &&
    ['factory-word-v2','factory-word-v3'].includes(prior.contract),'Unknown repair origin')
  let origin = prior?.id
  for (const b of batches) {
    requireEvidence(b.id===identity.key+'-b'+String(b.index).padStart(2,'0'),'Unexpected batch ID')
    if (b.outcome==='deferred') {
      checkDeferral(b,origin)
      continue
    }
    if (origin) {
      requireEvidence(b.change.mode==='Tirion reuse' && b.change.reuse===origin &&
        !b.change.selection && !b.selection,'Repair origin mismatch')
    } else {
      const s = b.change.selection
      requireEvidence(b.change.mode==='Tirion' && !b.change.reuse && !b.selection &&
        s?.status===0 && s.factory==='isolated' && !s.rejection &&
        ['factory-word-v2','factory-word-v3'].includes(s.contract),'Missing original Tirion choice')
      origin = b.id
    }
  }
  const counts = totals(batches)
  requireEvidence(['completed','verified','deferred','tirionRequests','tirionRepairs','reuseVerified']
    .every(key=>morning[key]===counts[key]),'Inconsistent handover totals')
  const eligible = !recovered && checkTiming(batches).longEnough && pilotReady(batches,prior)
  requireEvidence(morning.eligibleForReview===eligible && morning.candidateGate==='pending',
    'Unsupported review or gate status')
  return {tirionRequests:counts.tirionRequests,eligibleForReview:eligible}
}

// Only count work completed in the original interval. A recovery has its own clock.
export function firstSixHours(rows,timing) {
  const start = timestamp(timing.start)
  const deadline = start + minDuration
  const stop = Math.min(deadline,timestamp(timing.end))
  const hours = []
  const completed = rows.filter(b=>timestamp(b.end)<=stop)
  const events = rows.flatMap(b=>b.events)
  const hourMs = minDuration/6
  for (let from=start; from<stop; from+=hourMs) {
    const through = Math.min(from+hourMs,stop)
    // A completion exactly on an hour belongs to the hour that just ended.
    const within = end => {
      const at = timestamp(end)
      return (at>from || (at===from && from===start)) && at<=through
    }
    const batches = completed.filter(b=>within(b.end))
    hours.push({start:new Date(from).toISOString(),end:new Date(through).toISOString(),
      attempts:events.filter(a=>within(a.ended)).length,
      verified:batches.filter(b=>b.outcome==='verified').length,
      deferred:batches.filter(b=>b.outcome==='deferred').length,
      checks:batches.reduce((sum,b)=>sum+b.checks,0)})
  }
  const verified = completed.filter(b=>b.outcome==='verified').length
  return {start:timing.start,end:new Date(stop).toISOString(),reachedCutoff:stop===deadline,
    verified,deferred:completed.length-verified,checks:completed.reduce((sum,b)=>sum+b.checks,0),
    gapsOverThreshold:timing.gaps.filter(g=>timestamp(g.from)<stop).length,hours}
}

export function audit({state,ledger,morning,snapshot,recovery}) {
  const {identity,batches} = state
  const {revision,key} = identity
  const recovered = Boolean(snapshot)
  requireEvidence(typeof revision==='string' && /^[0-9a-f]{40}$/.test(revision) && identity.live===true && identity.rehearsal===false &&
    batches.length===batchCount && !state.active && morning.revision===revision && morning.key===key &&
    typeof morning.eligibleForReview==='boolean','Expected a finished live shift')
  requireEvidence(Boolean(state.interrupted)===recovered && recovered===Boolean(recovery),
    'A resumed run needs the original snapshot and separate recovery record')
  if (recovered) {
    requireEvidence(snapshot.batches.length===batchCount-1 && snapshot.active?.index===batchCount-1 &&
      JSON.stringify(snapshot.identity)===JSON.stringify(identity) &&
      JSON.stringify(snapshot.batches)===JSON.stringify(batches.slice(0,-1)) &&
      snapshot.interrupted===recovery.before.interrupted && recovery.before.revision===revision &&
      recovery.recoveryEnded===batches.at(-1).ended && morning.eligibleForReview===false,
      'Recovery and original checkpoint differ')
    requireEvidence(timestamp(snapshot.interrupted)>=timestamp(snapshot.batches.at(-1).ended) &&
      timestamp(recovery.recoveryStarted)>=timestamp(snapshot.interrupted),'Invalid recovery timing')
  }
  const lines = ledger.trim().split(/\r?\n/)
  requireEvidence(lines.length===batches.length,'Ledger length mismatch')
  const plan = planOrders(), marks = [], resumedMarks = []
  const rows = batches.map((b,i)=>{
    requireEvidence(lines[i]===JSON.stringify({revision,...b}),'Ledger mismatch at '+i)
    const resumed = recovered && i===batchCount-1
    return cleanBatch(b,i,plan[i],resumed ? recovery.recoveryStarted : b.started,resumed ? resumedMarks : marks)
  })
  if (recovered) intervals(resumedMarks)
  const timing = intervals(marks)
  const checks = rows.reduce((n,b)=>n+b.checks,0)
  const baselineFailures = rows.reduce((n,b)=>n+b.failures,0)
  requireEvidence(checks===morning.checks && checks/8===morning.orders &&
    rows.filter(b=>b.outcome==='verified').length===morning.verified &&
    baselineFailures===morning.baselineFailures,'Inconsistent totals')
  if (recovered) requireEvidence(recovery.before.spanMs===timing.spanMs &&
    recovery.before.checks===checks-rows.at(-1).checks && recovery.checks===checks,'Recovery totals differ')
  return {revision,verified:morning.verified,checks,orders:checks/8,baselineFailures,
    ...checkHandoffs(identity,batches,morning,recovered),
    firstSixHours:firstSixHours(recovered ? rows.slice(0,-1) : rows,timing),
    humanInput:'Not inferred from timestamps',candidateGate:'pending',timing,
    recovery:recovered ? {interrupted:snapshot.interrupted,started:recovery.recoveryStarted,
      ended:recovery.recoveryEnded,slot:batchCount-1} : null,rows}
}
