// Interrupt exactly after the worker has atomically persisted its fifth verification.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { checkResume, retainedAttempts } from './restart.mjs'
import { systemEnv } from '../src/child-env.mjs'

const id = 'kill-' + randomUUID()
const path = name => 'runs/' + id + '/' + name
const bytes = name => readFileSync(path(name),'utf8')
const hook = `
  const original = console.log
  console.log = (...args) => {
    original(...args)
    if (args[1] === 'verify-5') process.kill(process.pid, 'SIGKILL')
  }
`
function invoke(extra) {
  const result = spawnSync(process.execPath,[...extra,'omega.mjs',id],
    {env:systemEnv(),encoding:'utf8',timeout:180000})
  if (result.error) throw result.error
  assert.ok(!result.stderr.includes('OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT'),'Durable tool journal unavailable')
  return result
}
console.log('Running the preset hunt. This test stops its own worker after verification 5.')
const killed = invoke(['--import','data:text/javascript,'+encodeURIComponent(hook)])
assert.notEqual(killed.status,0)
assert.ok(!existsSync(path('verify-6.json')))
const frozen = ['omega.json','scout.json','reproduce.json','proposal.json','smith.json',
  'candidate/src/fixture.mjs',...retainedAttempts.map(name=>name+'.json')]
const saved = new Map(frozen.map(name => [name,bytes(name)]))
const lineage = JSON.parse(saved.get('omega.json')).state.toolJournalRunId
assert.ok(lineage,'Missing Omega journal lineage')
assert.ok(bytes('omega-tools.jsonl').trim(),'Missing durable tool entries')
console.log('Worker stopped. Saved 10 scans, 5 replays and 5 candidate orders. Restarting from the checkpoint.')
const resumed = invoke([])
assert.equal(resumed.status,0,'Recovery worker stopped. Inspect the private run records.')
assert.ok(JSON.parse(bytes('omega.json')).state.toolJournalRunId===lineage,'Journal lineage changed')
for (const [name,content] of saved) {
  if (name !== 'omega.json') assert.ok(bytes(name)===content,'A retained recovery record changed')
}
checkResume(resumed.stdout,JSON.parse(saved.get('verify-5.json')).at)
const after = JSON.parse(bytes('report.json')).after
assert.ok(after.passed===30 && after.checks===240 && after.suite==='passed','Incomplete candidate report')
console.log('Recovery passed. Original patch and attempts 1-5 retained. Resumed at 6.')
console.log('All 20 earlier attempts stayed unchanged. Verified 6 through 30 once each. All 240 checks passed.')
