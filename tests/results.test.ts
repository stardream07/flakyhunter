import { expect, test } from 'vitest'
import { observe, tirionLine } from '../src/results.mjs'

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
test('abstain on permission failure, timeout or empty model output', () => {
  const response = (outcome:string, final_text:string) => JSON.stringify({outcome:{status:outcome},final_text})
  const stdout = response('completed','patch')
  expect(tirionLine({status:0,stdout})).toBe('patch')
  for (const proc of [{status:1,stdout},{status:143,stdout},{error:{code:'ETIMEDOUT'}},
    {status:0,stdout:response('permission_fail','patch')},{status:0,stdout:response('completed','')},
    {status:0,stdout:'{}'},{status:0,stdout:'invalid'}]) expect(() => tirionLine(proc)).toThrow()
})
