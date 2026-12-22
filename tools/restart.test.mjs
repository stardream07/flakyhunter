import { test } from 'node:test'
import assert from 'node:assert/strict'
import windows from '../docs/evidence/windows-recovery.json' with {type:'json'}
import { checkResume, retainedAttempts } from './restart.mjs'
import { timestamp } from '../src/schedule.mjs'

const [control,restart] = windows.results
const line = event => event.slice(25)
const checkpoint = restart.events.findIndex(event=>line(event)==='verify-5 pass')
const at = restart.events[checkpoint].slice(0,24)
// The archived worker printed a longer report label. Only normalize that exact historical label.
const resumed = restart.events.slice(checkpoint+1).map(event=>
  event.replace(' report Sample passed. Human review required.',' report'))

test('the saved Windows restart preserves the control sequence and every verification',()=>{
  assert.equal(windows.sixHourEvidence,false)
  assert.equal(windows.modelCalls,0)
  assert.equal(restart.kind,'forced restart')
  assert.equal(restart.events.length,50)
  assert.deepEqual(restart.events.map(line),control.events.map(line))
  for (const run of windows.results) {
    const times = run.events.map(event=>timestamp(event.slice(0,24)))
    assert.ok(times.every((value,i)=>i===0 || value>=times[i-1]))
  }
  const before = restart.events.slice(0,checkpoint+1).map(line)
    .filter(step=>step.endsWith(' pass') || step.endsWith(' fail')).map(step=>step.split(' ')[0])
  assert.deepEqual(before,retainedAttempts)
  checkResume(resumed.join('\r\n'),at)
})

test('resuming rejects missing, repeated, reordered, failed and backdated work',()=>{
  const [six,seven,...rest] = resumed
  for (const rows of [
    [seven,...rest],[six,six,seven,...rest],[seven,six,...rest],
    [at+' proposal',...resumed],[at+' verify-5 pass',...resumed],
    [six.replace(' pass',' fail'),seven,...rest],
    [restart.events[0].slice(0,24)+' verify-6 pass',seven,...rest],
    resumed.slice(0,-1),[...resumed,resumed.at(-1)]
  ]) assert.throws(()=>checkResume(rows.join('\n'),at))
})
