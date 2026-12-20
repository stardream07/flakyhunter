import { expect, test } from 'vitest'
import { observe, tirionFactory } from '../src/results.mjs'

test('read actual assertions, reject skips, setup errors and contradictory exits', () => {
  const failure = {title:'price',status:'failed',failureMessages:['AssertionError: expected 8000 to be 10000']}
  const report = (t: object) => ({testResults:[{assertionResults:[t]}],success:false})
  expect(observe(report(failure),['price'],1).checks[0].actual).toBe(8000)
  expect(() => observe(report(failure),['price'],0)).toThrow()
  expect(() => observe(report(failure),['other'],1)).toThrow()
  expect(() => observe(report({...failure,status:'skipped'}),['price'],1)).toThrow()
  expect(() => observe(report({...failure,failureMessages:['setup failed']}),['price'],1)).toThrow()
  expect(() => observe({},[],1)).toThrow()
})
function response(final_text:unknown,other = {}) {
  return {status:0,stdout:JSON.stringify({
    outcome:{status:'completed'},exit_classification:'success',final_text,...other
  })}
}

test('accept a single isolated label and never apply free-form output', () => {
  for (const value of ['isolated','ISOLATED',' Isolated. ','`isolated`','**isolated**.'])
    expect(tirionFactory(response(value))).toBe('isolated')
  expect(() => tirionFactory(response('abstain'))).toThrow(/abstained/)
  expect(() => tirionFactory(response('leaking'))).toThrow(/shared cart/)
  for (const value of [undefined,null,{},['isolated'],'isolated; test.skip()','do not use isolated',
    'leaking or isolated','isolated\nextra','', 'isolated..','`isolated**'])
    expect(() => tirionFactory(response(value))).toThrow()
})

test('a plausible answer cannot override a failed run or conflicting data', () => {
  const {stdout} = response('isolated')
  for (const proc of [{status:1,stdout},{status:143,stdout},{error:{code:'ETIMEDOUT'}},
    {status:0,stdout:'invalid'},response('isolated',{exit_classification:'permission_fail'}),
    response('isolated',{exit_code:1}),response('isolated',{structured_output_error:'invalid'}),
    response('isolated',{structured_output:{factory:'leaking'}}),response('isolated',{outcome:{status:'cancelled'}})])
    expect(() => tirionFactory(proc)).toThrow()
})

test('exit one alone does not establish permission refusal or disclose model text', () => {
  const failed = (exit_classification:string) => ({
    ...response('private',{exit_classification}),status:1,stderr:'private'
  })
  expect(()=>tirionFactory(failed('failure'))).toThrow('Tirion unclassified failure')
  expect(()=>tirionFactory(failed('permission_fail'))).toThrow('Tirion permission refused')
  expect(()=>tirionFactory(failed('structured_output_invalid'))).toThrow(/schema/)
  expect(()=>tirionFactory({status:1,stdout:'',stderr:'out of memory private'})).toThrow('Tirion insufficient memory')
})
