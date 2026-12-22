import { test, expect } from 'vitest'
import { order, seeds, run, evidence } from '../src/hunt.mjs'
import { planOrders, timing, cadence, batchCount, totals, pilotReady, pilotLimit } from '../src/schedule.mjs'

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
  expect(seen.size).toBe(870 + 30 * pilotLimit)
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

test('review holds contribute no checks and cannot qualify a live pilot', () => {
  const hold = {id:'b00',outcome:'deferred'}
  const repair = {id:'b01',outcome:'verified',change:{mode:'Tirion'},after:{passed:30,checks:240}}
  const reuse = {...repair,id:'b02',change:{mode:'Tirion reuse'}}
  expect(pilotReady([hold])).toBe(false)
  expect(pilotReady([repair,hold])).toBe(false)
  expect(pilotReady([hold,repair,reuse])).toBe(true)
  expect(totals([hold,repair,reuse])).toEqual({
    completed:3,verified:2,deferred:1,reviewQueue:['b00'],orders:60,checks:480,
    tirionRequests:1,tirionRepairs:1,tirionHolds:[],reuseVerified:true
  })
})

test('a completed no-change call counts as a request and never a repair', () => {
  const hold = {id:'b00',outcome:'deferred',selection:{factory:'leaking'}}
  const repair = {id:'b01',outcome:'verified',change:{mode:'Tirion'},after:{passed:30,checks:240}}
  const reuse = {...repair,id:'b02',change:{mode:'Tirion reuse'}}
  expect(pilotReady([hold,reuse])).toBe(false)
  expect(pilotReady([hold,repair])).toBe(false)
  expect(pilotReady([hold,repair,reuse])).toBe(true)
  expect(totals([hold,repair,reuse])).toMatchObject({
    tirionRequests:2,tirionRepairs:1,tirionHolds:[{id:'b00',choice:'leaking'}],orders:60,checks:480
  })
})

test('a sleep inside an attempt breaks continuity even when consecutive batch gaps are short',()=>{
  const stamp = (ms:number)=>new Date(ms).toISOString()
  const pause = 60*60000
  const batches = Array.from({length:batchCount},(_,index)=>{
    const start = index*cadence+(index>14 ? pause : 0)
    const end = start+30000+(index===14 ? pause : 0)
    return {index,started:stamp(start),ended:stamp(end),
      attempts:[{started:stamp(start+1000),at:stamp(end-1000)}]}
  })
  const stats = timing(batches)
  expect(stats.continuous).toBe(false)
  expect(stats.longEnough).toBe(false)
  expect(stats.gaps).toHaveLength(1)
  expect(stats.gaps[0].ms).toBe(pause+28000)
  expect(timing([]).longEnough).toBe(false)
})
