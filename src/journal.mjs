import { order, evidence } from './hunt.mjs'
import { selectReplay } from './select-replay.mjs'

// Keep only the fields consumed by the offline player. The full records stay local.
function playbackRow(row,solo) {
  const expected = solo ? ['price'] : order(row.seed)
  if (!Array.isArray(row.checks) || row.checks.length !== expected.length)
    throw Error('Incomplete journal order')
  const checks = expected.map((name,i)=>{
    const test = row.checks[i]
    if (test?.name !== name || typeof test.pass !== 'boolean')
      throw Error('Invalid journal check')
    if (name !== 'price') {
      if (!test.pass) throw Error('Unrelated failure in journal')
      return {name,pass:true}
    }
    const actual = test.pass ? 10000 : 8000
    if (test.expected !== 10000 || test.actual !== actual) throw Error('Unexpected journal price')
    return {name,pass:test.pass,actual}
  })
  const pass = checks.every(test=>test.pass)
  if (row.pass !== pass || row.exitCode !== (pass ? 0 : 1)) throw Error('Contradictory journal verdict')
  return {seed:row.seed,checks,pass}
}

export function journalData(records, sample) {
  if (records.length !== 45 || sample.length !== 30 || new Set(sample).size !== 30)
    throw Error('Incomplete journal sample')
  const rows = records.map((row,i)=>playbackRow(row,i===14))
  const baseline = rows.slice(0,10)
  const pair = selectReplay(baseline)
  if (!pair || !evidence(baseline)) throw Error('Missing replay dependency')
  const {bad,good} = pair
  const planned = [...sample.slice(0,10),bad,good,bad,good,bad,bad,...sample.filter(seed=>seed!==bad)]
  if (rows.some((row,i)=>row.seed!==planned[i]) ||
      rows.slice(10,14).some((row,i)=>row.pass !== (i%2===1)) ||
      rows.slice(14).some(row=>!row.pass))
    throw Error('Replay evidence does not match the journal plan')
  return rows
}
