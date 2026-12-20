// Interrupt exactly after the worker has atomically persisted its fifth verification.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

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
    {encoding:'utf8',timeout:180000})
  if (result.error) throw result.error
  assert.doesNotMatch(result.stderr,/OMEGA_WORKFLOW_TOOL_JOURNAL_ABSENT/)
  console.log(result.stdout)
  return result
}
const killed = invoke(['--import','data:text/javascript,'+encodeURIComponent(hook)])
assert.notEqual(killed.status,0)
assert.ok(!existsSync(path('verify-6.json')))
const frozen = ['omega.json','proposal.json','smith.json','candidate/src/fixture.mjs',
  ...Array.from({length:5},(_,i) => 'verify-'+(i+1)+'.json')]
const saved = new Map(frozen.map(name => [name,bytes(name)]))
const lineage = JSON.parse(saved.get('omega.json')).state.toolJournalRunId
assert.ok(lineage,'Missing Omega journal lineage')
assert.ok(bytes('omega-tools.jsonl').trim(),'Missing durable tool entries')
const resumed = invoke([])
assert.equal(resumed.status,0,resumed.stderr)
assert.equal(JSON.parse(bytes('omega.json')).state.toolJournalRunId,lineage)
for (const [name,content] of saved) {
  if (name !== 'omega.json') assert.equal(bytes(name),content)
}
assert.doesNotMatch(resumed.stdout,/^\S+ (?:scout|reproduce|smith|verify-[1-5]\b)/m)
assert.match(resumed.stdout,/^\S+ verify-6 pass/m)
assert.equal(JSON.parse(bytes('report.json')).after.checks,240)
console.log('Recovery passed. Original patch and attempts 1-5 retained. Resumed at 6.')
