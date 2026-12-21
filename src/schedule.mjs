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

export function timing(batches) {
  const start = Date.parse(batches[0]?.started)
  const end = Date.parse(batches.at(-1)?.ended)
  const elapsed = end - start
  const gaps = batches.map((item,i) => {
    const before = i ? Date.parse(batches[i-1].ended) : start
    return Date.parse(item.started) - before
  })
  const continuous = gaps.every(ms => ms >= 0 && ms <= cadence + 120_000)
  return {elapsed,continuous,longEnough:continuous && elapsed >= minDuration &&
    batches.length === batchCount && batches.every((b,i) => b.index === i &&
      Date.parse(b.ended) > Date.parse(b.started))}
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
