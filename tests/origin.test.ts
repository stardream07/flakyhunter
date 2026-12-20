import { expect, test } from 'vitest'
import { validateOrigin } from '../src/origin.mjs'
import { allowed, original, run, isolated } from '../src/hunt.mjs'
import { pilotReady, totals } from '../src/schedule.mjs'

function evidence() {
  const session = {key:'prior-b00',team:true,live:true}
  const contract = 'factory-word-v2'
  const selection = {contract,status:0,factory:'isolated'}
  const smith = {mode:'Tirion',selection,before:original,patch:allowed}
  const verify = {suite:'passed',passed:30,checks:240}
  const records = new Map<string,unknown>(Object.entries({
    session,selection,smith,verify,proposal:{patch:allowed},requested:{mode:'tirion',contract},
    decision:{accepted:true,scout:'coupon-before-price',smith:'fresh-cart'},omega:{state:{}},
    report:{session,change:smith,after:verify}
  }))
  for (let seed=1;seed<=30;seed++) {
    const name = 'verify-'+seed
    records.set(name,{...run(seed,isolated),name,started:'start',at:'end',exitCode:0})
  }
  return records
}

test('reuse requires the original approved repair and 30 distinct passing orders', () => {
  const saved = evidence()
  const read = (name:string) => saved.get(name)
  expect(validateOrigin('prior-b00',read)).toEqual({id:'prior-b00',contract:'factory-word-v2',checks:240})
  expect(()=>validateOrigin('other-b00',read)).toThrow()
  for (const key of ['requested','decision','proposal','selection','smith','verify','verify-8']) {
    const value = read(key)
    saved.set(key,{})
    expect(()=>validateOrigin('prior-b00',read)).toThrow()
    saved.set(key,value)
  }
  saved.set('verify-30',{...run(1,isolated),name:'verify-30',started:'start',at:'end',exitCode:0})
  expect(()=>validateOrigin('prior-b00',read)).toThrow()
})

test('a prior repair needs two fresh checks against the same origin and never counts as a new request', () => {
  const prior = {id:'prior-b00'}
  const first = {id:'b00',outcome:'verified',change:{mode:'Tirion reuse',reuse:prior.id},after:{passed:30,checks:240}}
  const second = {...first,id:'b01'}
  expect(pilotReady([first],prior)).toBe(false)
  expect(pilotReady([first,second])).toBe(false)
  expect(pilotReady([first,{...second,change:{...first.change,reuse:'wrong'}}],prior)).toBe(false)
  expect(pilotReady([first,second],prior)).toBe(true)
  expect(totals([first,second])).toMatchObject({tirionRequests:0,tirionRepairs:0,checks:480})
})
