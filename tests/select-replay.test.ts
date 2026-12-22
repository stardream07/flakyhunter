import { expect, test } from 'vitest'
import { run } from '../src/hunt.mjs'
import { selectReplay } from '../src/select-replay.mjs'
import { planOrders } from '../src/schedule.mjs'

test('selects first observed replay seeds for every planned shift and pilot sample',()=>{
  for (const seeds of [...planOrders(),...planOrders(true)]) {
    const rows = seeds.slice(0,10).map(seed=>run(seed))
    expect(selectReplay(rows)).toEqual({suspect:'price',predecessor:'coupon',
      bad:rows.find(r=>!r.pass)?.seed,good:rows.find(r=>r.pass)?.seed})
  }
})

test('two changing failures in one fixed order do not implicate a predecessor',()=>{
  const rows = [null,'test001','test002'].map((failed,i)=>({seed:i+1,
    checks:['test001','test002','test003'].map(name=>({name,pass:name!==failed}))}))
  expect(selectReplay(rows)).toBe(null)
})

test('rejects competing explanations until a new order distinguishes them',()=>{
  const checks = (order,failed='')=>order.map(name=>({name,pass:name!==failed}))
  const rows = [
    {seed:90,checks:checks(['log','warm','render'],'render')},
    {seed:2,checks:checks(['render','warm','log'])}
  ]
  expect(selectReplay(rows)).toBe(null)
  rows.push({seed:1,checks:checks(['warm','render','log'],'render')})
  expect(selectReplay(rows)).toEqual({suspect:'render',predecessor:'warm',bad:90,good:2})
})
