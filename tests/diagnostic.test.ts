import { expect, test } from 'vitest'
import { describe as inspectBatch } from '../src/diagnostic.mjs'

test('reports an Omega failure without exposing raw error text', () => {
  const omega = {state:{steps:[{nodeId:'diagnose',status:'failed',error:'timeout private details'}]}}
  const output = inspectBatch((id:string)=>id==='omega'?omega:null)
  expect(output).toMatchObject({failedStep:'diagnose',reason:'timeout',tirionRequestMarker:false})
  expect(JSON.stringify(output)).not.toContain('private details')
})

test('keep uncertain model calls separate from abstention and rejected patches', () => {
  const records = new Map<string,unknown>()
  const read = (name:string) => records.get(name)
  records.set('decision',{accepted:false})
  expect(inspectBatch(read).reason).toBe('agent abstention')
  records.set('decision',{accepted:true})
  records.set('requested',{})
  expect(inspectBatch(read).action).toContain('Do not retry')
  records.set('declined',{reason:'Proposal outside allowed fixture line'})
  expect(inspectBatch(read).reason).toBe('patch rejected')
})
