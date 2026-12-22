import { expect, test } from 'vitest'
import { describe as inspectBatch, workerExit, missingBatch } from '../src/diagnostic.mjs'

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

test('report completed CLI exit zero separately from acceptance of a change', () => {
  const refused = inspectBatch((name:string)=>name==='declined'?{reason:'Tirion abstained',status:0}:null)
  expect(refused).toMatchObject({reason:'Tirion abstained',tirionExit:0,proposalSaved:false})
  const accepted = inspectBatch((name:string)=>name==='selection'?{factory:'isolated',status:0}:null)
  expect(accepted.tirionExit).toBe(0)
})

test('an old generic decline is not evidence of a permission failure', () => {
  const summary = (reason:string) => inspectBatch((name:string) =>
    name==='declined'?{reason,status:1}:null)
  expect(summary('Tirion stopped or denied permission').reason).toContain('cause unknown')
  expect(summary('Tirion permission refused').reason).toBe('Tirion permission refused')
  expect(summary('Tirion unclassified failure').reason).toContain('without a recognized reason')
})

test('a completed deferral and a verified report have distinct next steps', () => {
  const records = new Map<string,unknown>()
  const read = (name:string) => records.get(name)
  records.set('decision',{accepted:false})
  records.set('report',{outcome:'deferred'})
  expect(inspectBatch(read).reason).toBe('deferred for review')
  records.set('decision',{accepted:true})
  records.set('report',{after:{suite:'passed',checks:240}})
  for (let i=1;i<=30;i++) records.set('verify-'+i,{})
  expect(inspectBatch(read).reason).toBe('candidate verified')
})

test('a known choice to keep the fixture is distinct from a lost request', () => {
  const contract = 'factory-word-v3'
  const records = new Map<string,unknown>([
    ['decision',{accepted:true}],['requested',{mode:'tirion',contract}],
    ['report',{outcome:'deferred'}],['selection',{factory:'leaking',status:0,contract}]
  ])
  const read = (name:string) => records.get(name)
  expect(inspectBatch(read)).toMatchObject({
    reason:'Tirion selected the unchanged factory',verified:0,tirionExit:0,proposalSaved:false
  })
  expect(inspectBatch(read).action).toContain('No repair attempted')
  records.delete('selection')
  expect(inspectBatch(read).action).toContain('Do not retry')
})

test('rejected text stays separate from an explicit model abstention', () => {
  const contract = 'factory-word-v3'
  const data = new Map<string,unknown>([
    ['decision',{accepted:true}],['requested',{mode:'tirion',contract}],
    ['report',{outcome:'deferred'}],['selection',{factory:null,rejection:'invalid-format',status:0,contract}]
  ])
  const result = inspectBatch((id:string)=>data.get(id))
  expect(result.reason).toContain('invalid format')
  expect(result.verified).toBe(0)
})

test('missing folder reports the matching checkpoint without exposing worker messages', () => {
  const worker = workerExit({error:{code:'ENOMEM',message:'private data'}},false)
  expect(worker).toEqual({folderPresent:false,status:null,signal:null,error:'ENOMEM'})
  const state = {identity:{key:'night',priorRepair:{id:'prior-b00'}},active:{index:27,worker},
    interrupted:'2026-12-22T01:00:00Z',batches:Array.from({length:27},()=>({outcome:'verified'}))}
  expect(missingBatch('night-b27',state)).toMatchObject({completed:27,worker})
  expect(missingBatch('night-b27',state).action).toContain('recover-last.mjs')
  expect(missingBatch('night-b26',state).reason).toContain('Check the shift ID')
  expect(missingBatch('night-b27',null).reason).toContain('Check the shift ID')
  expect(workerExit({status:1,error:{code:'sensitive'}},true).error).toBe('other')
})
