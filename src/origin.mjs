// Read local evidence only. Never load code from a previous candidate.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { order, cases, original, allowed } from './hunt.mjs'

const expected = new Map(cases.map(([name,cents])=>[name,cents]))
const same = (a,b) => JSON.stringify(a) === JSON.stringify(b)
export function validateOrigin(id, read) {
  const report = read('report')
  const session = read('session')
  const decision = read('decision')
  const request = read('requested')
  const selection = read('selection')
  const change = read('smith')
  const after = read('verify')
  if (session.key !== id || session.team !== true || session.live !== true || session.reuse ||
      !same(report.session,session) || !read('omega').state || report.outcome === 'deferred' ||
      decision.accepted !== true || decision.scout !== 'coupon-before-price' || decision.smith !== 'fresh-cart')
    throw Error('Origin lacks an approved live Omega review')
  if (request.mode !== 'tirion' || !['factory-word-v2','factory-word-v3'].includes(request.contract) ||
      selection.contract !== request.contract || selection.status !== 0 || selection.factory !== 'isolated' ||
      !same(change.selection,selection) || change.mode !== 'Tirion' || change.reuse ||
      change.before !== original || change.patch !== allowed || read('proposal').patch !== allowed ||
      !same(report.change,change)) throw Error('Origin lacks a matching Tirion repair')
  if (!same(report.after,after) || after.suite !== 'passed' || after.passed !== 30 || after.checks !== 240)
    throw Error('Origin lacks completed candidate verification')
  const seen = new Set()
  for (let i=1;i<=30;i++) {
    const row = read('verify-'+i)
    const names = order(row.seed)
    const signature = names.join()
    if (row.name !== 'verify-'+i || !row.started || !row.at || row.pass !== true || row.exitCode !== 0 ||
        seen.has(signature) || row.checks.length !== names.length ||
        row.checks.some((t,j)=>t.name !== names[j] || t.pass !== true ||
          t.actual !== expected.get(t.name) || t.expected !== t.actual))
      throw Error('Invalid source verification at order '+i)
    seen.add(signature)
  }
  return {id,contract:request.contract,checks:after.checks}
}

export function checkOrigin(root,id) {
  if (!/^[a-z0-9][a-z0-9_-]{0,30}-b\d{2}$/i.test(id)) throw Error('Use an original batch ID ending in -bNN')
  const dir = join(root,'runs',id)
  if (['declined','failure'].some(name=>existsSync(join(dir,name+'.json'))))
    throw Error('Source batch contains a failure or rejection')
  const read = name => {
    try { return JSON.parse(readFileSync(join(dir,name+'.json'),'utf8')) }
    catch { throw Error('Missing or unreadable source record '+id+'/'+name+'.json') }
  }
  const result = validateOrigin(id,read)
  for (const file of ['src/fixture.mjs','src/hunt.mjs','fixture/cart.test.ts']) {
    const current = readFileSync(join(root,file),'utf8')
    const target = file === 'src/fixture.mjs' ? current.replace(original,allowed) : current
    if (readFileSync(join(dir,'candidate',file),'utf8') !== target)
      throw Error('Source fixture or tests differ from this checkout: '+file)
  }
  return result
}
