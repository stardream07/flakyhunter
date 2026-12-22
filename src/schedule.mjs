import { order, seeds } from './hunt.mjs'

export const batchCount = 28
export const pilotLimit = 4
export const cadence = 15 * 60_000
export const minDuration = 6 * 60 * 60_000

// A different seed can still produce a duplicate permutation.
export function planOrders(rehearsal = false) {
  const seen = new Set(seeds(30).map(n => order(n).join()))
  let seed = 30
  const batches = Array.from({length:batchCount + (rehearsal ? pilotLimit : 0)}, () => {
    const batch = []
    while (batch.length < 30) {
      const signature = order(++seed).join()
      if (!seen.has(signature)) {
        seen.add(signature)
        batch.push(seed)
      }
    }
    return coverPredecessors(batch)
  })
  return rehearsal ? batches.slice(batchCount) : batches
}

export function timestamp(value) {
  const ms = Date.parse(value)
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== value) throw Error('Invalid UTC timestamp')
  return ms
}

// Scheduled silence is expected. This is a project heuristic, never a ruling on human input.
export function intervals(marks) {
  if (!marks.length) throw Error('Empty timeline')
  const gaps = []
  let start = marks[0], previous = start, longest = {start,end:start,ms:0}
  for (const at of marks) {
    const delta = timestamp(at)-timestamp(previous)
    if (delta < 0) throw Error('Out-of-order clock')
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

export function timing(batches) {
  const marks = batches.flatMap(b=>[b.started,...(b.attempts ?? []).flatMap(a=>[a.started,a.at]),b.ended])
  let window
  try { window = intervals(marks) }
  catch { return {elapsed:null,continuous:false,longEnough:false,clockError:true} }
  const continuous = window.gaps.length === 0
  return {elapsed:window.spanMs,continuous,gaps:window.gaps,longestStretchMs:window.longest.ms,
    longEnough:continuous && window.sixHoursWithinThreshold && batches.length === batchCount &&
      batches.every((b,i)=>b.index===i && timestamp(b.ended)>timestamp(b.started))}
}

// Different predecessor signatures distinguish correlated tests without consulting outcomes.
function coverPredecessors(pool) {
  const names = order(pool[0]).filter(name => name !== 'price')
  const signature = (name, samples) => samples.map(seed => {
    const ids = order(seed)
    return ids.indexOf(name) < ids.indexOf('price') ? '1' : '0'
  }).join('')
  const selected = []
  while (selected.length < 10) {
    const score = seed => {
      const sample = [...selected,seed]
      const patterns = names.map(n => signature(n,sample))
      return new Set([...patterns,'1'.repeat(sample.length),'0'.repeat(sample.length)]).size
    }
    const scores = new Map(pool.map(seed => [seed,score(seed)]))
    pool.sort((a,b) => scores.get(b) - scores.get(a))
    selected.push(pool.shift())
  }
  return [...selected,...pool]
}

export function totals(batches) {
  const verified = batches.filter(b=>b.outcome === 'verified')
  const reviewQueue = batches.filter(b=>b.outcome === 'deferred').map(b=>b.id)
  const tirionRepairs = verified.filter(b=>b.change.mode === 'Tirion').length
  const tirionHolds = batches.filter(b=>b.outcome === 'deferred' && b.selection)
    .map(b=>b.selection.rejection ? {id:b.id,rejection:b.selection.rejection} :
      {id:b.id,choice:b.selection.factory})
  return {
    completed:batches.length,verified:verified.length,deferred:reviewQueue.length,reviewQueue,
    orders:verified.reduce((sum,b)=>sum+b.after.passed,0),
    checks:verified.reduce((sum,b)=>sum+b.after.checks,0),
    tirionRequests:tirionRepairs + tirionHolds.length,tirionRepairs,tirionHolds,
    reuseVerified:verified.some(b=>b.change.mode === 'Tirion reuse')
  }
}

export function pilotReady(batches,priorRepair = null) {
  const evidence = totals(batches)
  if (priorRepair) {
    const verified = batches.filter(b=>b.outcome === 'verified')
    return evidence.tirionRequests === 0 && new Set(verified.map(b=>b.id)).size >= 2 &&
      verified.every(b=>b.change.mode === 'Tirion reuse' && b.change.reuse === priorRepair.id)
  }
  return evidence.tirionRepairs === 1 && evidence.reuseVerified
}
