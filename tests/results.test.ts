import { expect, test } from 'vitest'
import { observe, tirionChoice, noChangeChoice, tirionSelection, reviewOnlyResult } from '../src/results.mjs'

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

test('parse only a single factory decision from a completed response', () => {
  for (const value of ['isolated','ISOLATED',' Isolated. ','`isolated`','**isolated**.'])
    expect(tirionChoice(response(value))).toBe('isolated')
  expect(tirionChoice(response('abstain'))).toBe('abstain')
  expect(tirionChoice(response('leaking'))).toBe('leaking')
  for (const value of [undefined,null,{},['isolated'],'isolated; test.skip()','do not use isolated',
    'leaking or isolated','isolated\nextra','', 'isolated..','`isolated**'])
    expect(() => tirionChoice(response(value))).toThrow()
})

test('a plausible answer cannot override a failed run or conflicting data', () => {
  const {stdout} = response('isolated')
  for (const proc of [{status:1,stdout},{status:143,stdout},{error:{code:'ETIMEDOUT'}},
    {status:0,stdout:'invalid'},response('isolated',{exit_classification:'permission_fail'}),
    response('isolated',{exit_code:1}),response('isolated',{structured_output_error:'invalid'}),
    response('isolated',{structured_output:{factory:'leaking'}}),response('isolated',{outcome:{status:'cancelled'}})])
    expect(() => tirionChoice(proc)).toThrow()
})

test('exit one alone does not establish permission refusal or disclose model text', () => {
  const failed = (exit_classification:string) => ({
    ...response('private',{exit_classification}),status:1,stderr:'private'
  })
  expect(()=>tirionChoice(failed('failure'))).toThrow('Tirion unclassified failure')
  expect(()=>tirionChoice(failed('permission_fail'))).toThrow('Tirion permission refused')
  expect(()=>tirionChoice(failed('structured_output_invalid'))).toThrow(/schema/)
  expect(()=>tirionChoice({status:1,stdout:'',stderr:'out of memory private'})).toThrow('Tirion insufficient memory')
})

test('a no-change decision requires a matching request and a successful explicit label', () => {
  const request = {mode:'tirion',contract:'factory-word-v3'}
  const selection = {contract:request.contract,status:0,factory:'leaking'}
  expect(noChangeChoice(request,selection)).toBe(true)
  expect(noChangeChoice(request,{...selection,factory:'abstain'})).toBe(true)
  expect(noChangeChoice(null,selection)).toBe(false)
  for (const value of [null,{...selection,status:1},{...selection,contract:'unknown'},
    {...selection,factory:'isolated'},{...selection,factory:'unrecognized'}])
    expect(noChangeChoice(request,value)).toBe(false)
  expect(()=>tirionChoice({...response('leaking'),status:1})).toThrow()
})

test('only completed nonempty rejected text becomes a format hold without a factory', () => {
  const request = {mode:'tirion',contract:'factory-word-v3'}
  for (const answer of ['leaking or isolated','do not choose isolated','isolated\nextra','private']) {
    const choice = tirionSelection(response(answer))
    expect(choice).toEqual({factory:null,rejection:'invalid-format'})
    const selection = {...choice,status:0,contract:request.contract}
    expect(reviewOnlyResult(request,selection)).toBe(true)
    expect(reviewOnlyResult(request,{...selection,status:1})).toBe(false)
    expect(reviewOnlyResult(request,{...selection,factory:'isolated'})).toBe(false)
    expect(reviewOnlyResult(request,{...selection,rejection:null})).toBe(false)
  }
  for (const proc of [response(''),response(null),response('bad',{outcome:{status:'cancelled'}}),
    {status:0,stdout:'oops'},{...response('bad'),status:1},response('bad',{structured_output:{}})])
    expect(()=>tirionSelection(proc)).toThrow()
})
