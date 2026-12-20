import { test, expect } from 'vitest'
import { order, seeds, run, evidence } from '../src/hunt.mjs'
import { planOrders, timing, cadence, batchCount } from '../src/schedule.mjs'

test('each night exercises 840 different orders outside the demo', () => {
  const batches = planOrders()
  expect(batches.length).toBe(28)
  const seen = new Set(seeds(30).map(seed => order(seed).join()))
  for (const batch of batches) {
    expect(batch).toHaveLength(30)
    for (const seed of batch) seen.add(order(seed).join())
    expect(evidence(batch.slice(0,10).map(seed => run(seed)))).toBe(true)
  }
  expect(seen.size).toBe(870)
  for (const batch of planOrders(true)) {
    for (const seed of batch) seen.add(order(seed).join())
    expect(evidence(batch.slice(0,10).map(seed => run(seed)))).toBe(true)
  }
  expect(seen.size).toBe(930)
})
test('short rehearsals, gaps and reversals cannot meet the timing threshold', () => {
  const batches = Array.from({length:batchCount},(_,index) => ({
    index, started:new Date(index * cadence).toISOString(),
    ended:new Date(index * cadence + 30000).toISOString()
  }))
  expect(timing(batches).longEnough).toBe(true)
  expect(timing(batches.slice(1)).longEnough).toBe(false)
  expect(timing(batches.map(b => ({...b,ended:b.started}))).longEnough).toBe(false)
  batches[2].started = new Date(4 * cadence).toISOString()
  expect(timing(batches).continuous).toBe(false)
})
