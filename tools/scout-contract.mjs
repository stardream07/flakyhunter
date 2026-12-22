import assert from 'node:assert/strict'
import { run, seeds } from '../src/hunt.mjs'
import { planOrders } from '../src/schedule.mjs'

function row(seed,names,failure) {
  return {seed,checks:names.map(name=>({name,pass:name!==failure}))}
}

export function checkSelector(selectReplay) {
  assert.equal(typeof selectReplay,'function','Export a named selectReplay function')
  let checks = 0
  function check(rows,expected,label) {
    const before = JSON.stringify(rows)
    const result = selectReplay(rows)
    assert.equal(JSON.stringify(rows),before,'Input mutation: '+label)
    assert.deepEqual(result,expected,label)
    checks++
  }

  // A third test appears on both sides, so it cannot explain the failure.
  const cases = [
    ['load timezone','render date','write log'],
    ['__proto__','constructor','toString'],
    ['warm cache','quote','preview']
  ]
  for (const [cause,suspect,other] of cases) {
    const a = row(30,[cause,suspect,other],suspect)
    const b = row(6,[other,suspect,cause])
    const c = row(1,[other,cause,suspect],suspect)
    const d = row(2,[suspect,other,cause])
    const answer = {suspect,predecessor:cause,bad:30,good:6}
    check([a,b,c,d],answer,'Use the first observed seeds, not the lowest numbers')
    check([d,c,b,a],{...answer,bad:1,good:2},'Reverse input order')
    check([a,c],null,'Consistent failure')
    check([b,d],null,'Stable passes')
    check([c,d],null,'Two perfect explanations')
    check([a,b,row(91,[cause,suspect,other])],null,'Conflicting outcomes')
    check([a,b,row(91,[cause,other,suspect],other)],null,'Multiple intermittent tests')
    check([a,b,{...c,seed:a.seed}],null,'Duplicate seeds')
    check([a,b,row(91,[cause,cause,suspect],suspect)],null,'Repeated test name')
    check([a,b,row(91,[cause,suspect],suspect)],null,'Missing test')
    check([a,b,row(91,['unknown',cause,suspect],suspect)],null,'Changed set')
    check([a,b,{seed:91,checks:[...a.checks.slice(0,2),{name:other,pass:1}]}],null,'Non-boolean')
    check([a,b,{...c,seed:0}],null,'Invalid seed')
    check([a,b,{...c,seed:2.1}],null,'Fractional seed')
  }
  for (const invalid of [null,{},[],[null],[{seed:1,checks:[]}],[{seed:1,checks:[null]}]])
    check(invalid,null,'Malformed input')

  const pair = ['testA','testB']
  check([row(1234,pair,'testB'),row(5678,pair,'testA'),row(91011,pair)],null,
    'Two intermittent tests in a fixed order')

  // From the second offline Tirion example. The order never changes, but the failing test does.
  const triple = ['test001','test002','test003']
  check([row(1,triple),row(2,triple,'test001'),row(3,triple,'test002')],null,
    'Tirion example with multiple suspects')
  const bad = row(98,pair,'testB'), good = row(7,[...pair].reverse())
  check([good,bad],{suspect:'testB',predecessor:'testA',bad:98,good:7},'Two tests, pass first')
  check([good,{...bad,checks:bad.checks.map(t=>({...t,pass:false}))}],null,'Two failures at once')
  check([good,{...bad,seed:Number.MAX_SAFE_INTEGER+1}],null,'Unsafe integer')
  check([good,{...bad,checks:[null,bad.checks[1]]}],null,'Null check in valid-length list')
  check([row(1,['  ','testB'],'testB'),row(2,['testB','  '])],null,'Blank predecessor')
  check([good,row(22,pair)],null,'Passing orders on both sides')
  check([{...bad,pass:true},{...good,pass:false}],{suspect:'testB',predecessor:'testA',bad:98,good:7},
    'Ignore contradictory row metadata')

  const samples = [seeds(30),...planOrders(),...planOrders(true)]
  for (const sample of samples) {
    const rows = sample.slice(0,10).map(seed=>run(seed))
    const bad = rows.find(r=>!r.pass).seed
    const good = rows.find(r=>r.pass).seed
    check(rows,{suspect:'price',predecessor:'coupon',bad,good},'Scheduled sample starting at '+sample[0])
  }
  return {checks,samples:samples.length}
}
