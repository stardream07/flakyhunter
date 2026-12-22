import { timestamp } from '../src/schedule.mjs'

const entries = (name,start,count) => Array.from({length:count},(_,i)=>name+'-'+(i+start))

// Verify-5 is persisted before the kill. Include every earlier scan and replay in the comparison.
export const retainedAttempts = [
  ...entries('scout',1,10),...entries('reproduce',0,5),...entries('verify',1,5)
]

export function checkResume(stdout,checkpoint) {
  const expected = entries('verify',6,25).map(name=>name+' pass')
  expected.push('verify','report')
  let previous = timestamp(checkpoint)
  let index = 0
  for (const line of stdout.split(/\r?\n/)) {
    const match = /^(\S+) (scout|reproduce|smith|proposal|requested|selection|declined|verify|report)\b(.*)$/.exec(line)
    if (!match) continue
    const at = timestamp(match[1])
    const step = match[2] + match[3].trimEnd()
    if (at<previous || step!==expected[index]) throw Error('Unexpected or repeated step after restart')
    previous = at
    index++
  }
  if (index!==expected.length) throw Error('Incomplete verification after restart')
}
