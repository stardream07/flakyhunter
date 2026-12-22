import { expect, test } from 'vitest'
import { isolated, leaking, run, seeds } from '../src/hunt.mjs'
import { journalData } from '../src/journal.mjs'
import { planOrders } from '../src/schedule.mjs'

function records(sample) {
  const scan = sample.slice(0,10).map(seed=>run(seed))
  const bad = scan.find(row=>!row.pass).seed
  const good = scan.find(row=>row.pass).seed
  const verify = [bad,...sample.filter(seed=>seed!==bad)]
  return [...scan,...[bad,good,bad,good].map(seed=>run(seed)),run(bad,leaking,['price']),
    ...verify.map(seed=>run(seed,isolated))].map(row=>({...row,exitCode:row.pass?0:1}))
}

test('exports only playback data for every shift, pilot and demo batch',()=>{
  for (const sample of [seeds(30),...planOrders(),...planOrders(true)]) {
    const data = records(sample)
    const privateRows = data.map(row=>({...row,note:'private marker',
      checks:row.checks.map(check=>({...check,metadata:'private marker'}))}))
    const result = journalData(privateRows,sample)
    expect(result.length).toBe(45)
    expect(JSON.stringify(result).includes('private marker')).toBe(false)
    expect(result[14].checks).toEqual([{name:'price',pass:true,actual:10000}])
    expect(result[15].seed).toBe(result[10].seed)
  }
})

test('a replay cannot silently substitute a different order, price or exit code',()=>{
  const sample = seeds(30)
  const data = records(sample)
  const replaced = data.slice()
  replaced[18]=data[17]
  expect(()=>journalData(replaced,sample)).toThrow(/plan/)
  const price = data[14].checks[0]
  price.actual=8000
  expect(()=>journalData(data,sample)).toThrow(/price/)
  price.actual=10000
  data[14].exitCode=1
  expect(()=>journalData(data,sample)).toThrow(/verdict/)
})
