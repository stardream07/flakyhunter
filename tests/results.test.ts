import { expect, test } from 'vitest'
import { observe, tirionFactory, factorySchema } from '../src/results.mjs'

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
function response(structured_output:unknown,other = {}) {
  return {status:0,stdout:JSON.stringify({
    outcome:{status:'completed'},exit_classification:'success',structured_output,...other
  })}
}

test('only a completed structured isolated choice can change the fixture', () => {
  expect(factorySchema.additionalProperties).toBe(false)
  const choice = {factory:'isolated'}
  expect(tirionFactory(response(choice))).toBe('isolated')
  expect(() => tirionFactory(response({factory:'abstain'}))).toThrow(/abstained/)
  expect(() => tirionFactory(response({factory:'leaking'}))).toThrow(/shared cart/)
  for (const value of [undefined,null,{},[choice],'isolated',{factory:'isolated; test.skip()'},
    {factory:'isolated',extra:true},{factory:['isolated']},{factory:'ISOLATED'}]) {
    expect(() => tirionFactory(response(value,{final_text:'export const fixture = isolated'}))).toThrow(/schema/)
  }
})

test('CLI errors override a seemingly valid choice', () => {
  const choice = {factory:'isolated'}
  const {stdout} = response(choice)
  for (const proc of [{status:1,stdout},{status:143,stdout},{error:{code:'ETIMEDOUT'}},
    {status:0,stdout:'invalid'},response(choice,{exit_classification:'permission_fail'}),
    response(choice,{structured_output_error:'invalid'}),response(choice,{outcome:{status:'cancelled'}})])
    expect(() => tirionFactory(proc)).toThrow()
})
