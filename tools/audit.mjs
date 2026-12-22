import { order, allowed } from '../src/hunt.mjs'
import { batchCount, cadence, minDuration, planOrders } from '../src/schedule.mjs'

function requireEvidence(ok,message) {
  if (!ok) throw Error('Cannot reconcile evidence. '+message)
}

function timestamp(value) {
  const ms = Date.parse(value)
  requireEvidence(Number.isFinite(ms) && new Date(ms).toISOString() === value,'Invalid UTC timestamp')
  return ms
}

// Scheduled silence is expected. This is a project heuristic, never a ruling on human input.
export function intervals(marks) {
  requireEvidence(marks.length > 0,'Empty timeline')
  const gaps = []
  let start = marks[0], previous = start, longest = {start,end:start,ms:0}
  for (const at of marks) {
    const delta = timestamp(at)-timestamp(previous)
    requireEvidence(delta >= 0,'Out-of-order clock')
    if (delta > cadence+120000) {
      gaps.push({from:previous,to:at,ms:delta})
      start = at
    }
    const ms = timestamp(at)-timestamp(start)
    if (ms > longest.ms) longest = {start,end:at,ms}
    previous = at
  }
  return {start:marks[0],end:previous,spanMs:timestamp(previous)-timestamp(marks[0]),
    gaps,longest,sixHoursWithinThreshold:longest.ms >= minDuration}
}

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
  if (verified) requireEvidence(!pool.size && b.decision?.accepted === true &&
    b.decision.scout === 'coupon-before-price' && b.decision.smith === 'fresh-cart' &&
    b.after?.passed===30 && b.after.checks===240 && b.after.suite==='passed' &&
    b.change?.patch===allowed && ['Tirion','Tirion reuse'].includes(b.change.mode),'Unverified change')
  else requireEvidence(!b.change && !b.after,'Inconsistent deferred record')
  return {index,start,end:b.ended,failures:failures.length,outcome:b.outcome,
    mode:verified ? b.change.mode : null,checks:verified ? 240 : 0,events}
}

export function audit({state,ledger,morning,snapshot,recovery}) {
  const {identity,batches} = state
  const {revision,key} = identity
  const recovered = Boolean(snapshot)
  requireEvidence(/^[0-9a-f]{40}$/.test(revision) && identity.live===true && identity.rehearsal===false &&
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
    baselineFailures===morning.baselineFailures && Number.isSafeInteger(morning.tirionRequests) &&
    morning.tirionRequests>=0,'Inconsistent totals')
  if (recovered) requireEvidence(recovery.before.spanMs===timing.spanMs &&
    recovery.before.checks===checks-rows.at(-1).checks && recovery.checks===checks,'Recovery totals differ')
  return {revision,verified:morning.verified,checks,orders:checks/8,baselineFailures,
    tirionRequests:morning.tirionRequests,eligibleForReview:morning.eligibleForReview,
    humanInput:'Not inferred from timestamps',candidateGate:'pending',timing,
    recovery:recovered ? {interrupted:snapshot.interrupted,started:recovery.recoveryStarted,
      ended:recovery.recoveryEnded,slot:batchCount-1} : null,rows}
}
