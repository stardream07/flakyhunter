import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { run, order, seeds, leaking, isolated, evidence, original, allowed, acceptPatch } from './hunt.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
export const key = process.argv[2] || 'first'
if (!/^[a-z0-9][a-z0-9_-]{0,45}$/i.test(key)) throw Error('Choose a simple run ID')
const live = process.argv.includes('--tirion')
const dir = join(root,'runs',key)
const scratch = join(dir,'candidate')
const path = name => join(dir,name+'.json')
mkdirSync(dir,{recursive:true})
export const read = name => existsSync(path(name)) ? JSON.parse(readFileSync(path(name),'utf8')) : null
export function write(name,obj) {
  writeFileSync(path(name)+'.tmp',JSON.stringify(obj,null,2))
  renameSync(path(name)+'.tmp',path(name))
}
const fixture = 'src/fixture.mjs'
const sources = ['index.html','src/hunt.mjs',fixture,'fixture/cart.test.ts','src/worker.mjs','omega.mjs','package.json']
if (existsSync(join(root,'package-lock.json'))) sources.push('package-lock.json')
const source = f => readFileSync(join(root,f),'utf8')
const version = createHash('sha256').update(JSON.stringify([process.version,live,process.argv[1],...sources.map(source)])).digest('hex')
if (read('session') && read('session').version !== version) throw Error('Inputs changed. Start another run ID.')
if (!read('session')) write('session',{key,version,live,started:new Date().toISOString()})
export const stages = ['scout','reproduce','smith','verify','report']
const validSource = source(fixture).replace(original,allowed)
if (!source(fixture).includes(original)) throw Error('Unexpected baseline fixture')
function log(name,data) {
  const result = {at:new Date().toISOString(),name,...data}
  write(name,result)
  console.log(result.at,name,result.verdict ?? '')
  return result
}
function attempt(stage, seed, index, only=false) {
  const id = stage + '-' + index
  if (read(id)) return read(id)
  const patched = stage === 'verify'
  const cwd = patched ? scratch : root
  const selected = only ? ['price'] : order(seed)
  const expected = run(seed,patched ? isolated : leaking,selected)
  const env = { HUNT_SEED:String(seed), HUNT_ONLY:only?'price':'', CI:'1' }
  for (const name of ['PATH','SystemRoot','TEMP','TMP','HOME','USERPROFILE','LOCALAPPDATA','APPDATA','COMSPEC','PATHEXT'])
    if (process.env[name]) env[name]=process.env[name]
  const output = path(id+'-vitest')
  const proc = spawnSync(process.execPath,[join(root,'node_modules/vitest/vitest.mjs'),
    'run','--dir=fixture','--no-file-parallelism','--retry=0','--reporter=json','--outputFile='+output],
    {cwd,env,timeout:90000,encoding:'utf8'})
  if (proc.error || proc.status !== (expected.pass ? 0 : 1) || !existsSync(output))
    throw Error('Vitest stopped unexpectedly for '+id+' '+(proc.error?.message || proc.stderr.slice(-500)))
  const result = read(id+'-vitest')
  const tests = result.testResults.flatMap(file => file.assertionResults)
  if (tests.length !== selected.length || tests.some((t,i) => t.title !== selected[i] ||
    t.status !== (expected.checks[i].pass ? 'passed':'failed')))
    throw Error('Unexpected result/order. Inspect '+output)
  return log(id,{...expected,verdict:expected.pass?'pass':'fail',ms:tests.reduce((n,t)=>n+(t.duration||0),0)})
}
function requestPatch() {
  if (!live) return allowed
  if (read('requested')) throw Error('Interrupted Tirion request. Inspect it before starting a new run.')
  log('requested',{mode:'tirion'})
  const prompt = [
    'Return only a replacement final line for src/fixture.mjs. Do not run tools or edit files.',
    source(fixture),source('src/hunt.mjs'),
    'The coupon leaks into the price test. The only available factories are leaking and isolated.',
    'Reproduction evidence:', JSON.stringify(read('reproduce'))
  ].join('\n')
  const proc = spawnSync(process.platform==='win32'?'tirion.exe':'tirion',['--prompt','Reply with the requested single line only. Use the supplied input.','--format','result-json','--prompt-permission-mode','fail-on-ask'],
    {cwd:scratch,input:prompt,encoding:'utf8',timeout:125000})
  if (proc.error || proc.status !== 0) throw Error('Tirion unavailable or declined the request. No edit applied.')
  const response = JSON.parse(proc.stdout)
  if (!response.outcome || typeof response.final_text !== 'string') throw Error('Unexpected Tirion result format.')
  return response.final_text
}
function ensureCandidate() {
  if (read('smith')?.patch !== allowed || readFileSync(join(scratch,fixture),'utf8') !== validSource)
    throw Error('Candidate changed. Refusing verification.')
  for (const f of ['src/hunt.mjs','fixture/cart.test.ts'])
    if (readFileSync(join(scratch,f),'utf8') !== source(f)) throw Error('Unexpected change in '+f)
}
export async function perform(stage) {
  if (read(stage)) return
  const index = stages.indexOf(stage)
  if (index < 0 || (index && !read(stages[index-1]))) throw Error('Bad stage order')
  if (stage === 'scout') {
    const rows = seeds(10).map(s=>attempt(stage,s,s))
    if (!evidence(rows)) throw Error('No matching order dependency')
    log(stage,{bad:rows.find(r=>!r.pass).seed,good:rows.find(r=>r.pass).seed,failures:rows.filter(r=>!r.pass).length})
  } else if (stage === 'reproduce') {
    const {bad,good} = read('scout')
    const rows = [bad,good,bad,good].map((s,i)=>attempt(stage,s,i))
    const solo = attempt(stage,bad,4,true)
    if (!evidence(rows) || !solo.pass) throw Error('Not reproducible')
    log(stage,{rows,solo})
  } else if (stage === 'smith') {
    mkdirSync(scratch,{recursive:true})
    let patch = read('proposal')?.patch
    if (!patch) {
      const candidate = requestPatch()
      if (!acceptPatch(candidate)) throw Error('Rejected proposal. Review required.')
      patch = candidate.trim()
      log('proposal',{patch})
    }
    if (!acceptPatch(patch)) throw Error('Rejected stored patch')
    for (const d of ['src','fixture']) mkdirSync(join(scratch,d),{recursive:true})
    for (const f of ['src/hunt.mjs','fixture/cart.test.ts']) copyFileSync(join(root,f),join(scratch,f))
    writeFileSync(join(scratch,fixture),source(fixture).replace(original,patch))
    log(stage,{patch,mode:live?'Tirion':'preset',before:original})
  } else if (stage === 'verify') {
    ensureCandidate()
    const sample = seeds(30)
    const rows = sample.map(s=>attempt(stage,s,s))
    if (rows.some(row=>!row.pass)) throw Error('Verification failed')
    log(stage,{passed:rows.length,checks:rows.length*8})
  } else {
    ensureCandidate()
    log(stage,{session:read('session'),before:read('scout'),change:read('smith'),after:read('verify'),
      qualityGate:'Not checked',verdict:'Sample passed. Human review required.'})
  }
}
export function finish() {
  const report = read('report')
  const data = [...seeds(10).map(s=>read('scout-'+s)),
    ...seeds(5,0).map(i=>read('reproduce-'+i)),
    ...seeds(30).map(s=>read('verify-'+s))]
  if (!report || data.some(r=>!r)) throw Error('Incomplete evidence')
  const json = JSON.stringify(data).replaceAll('<','\\u003c')
  const doc = source('index.html')
    .replace('const archive=null','const archive='+json)
    .replace('Start hunt','Play saved hunt')
    .replace('Browser lab &nbsp;·&nbsp; Preset repairs &nbsp;·&nbsp; No repository changes',
      'Vitest replay · '+(live?'Tirion':'Preset')+' · '+key+' · SonarQube pending')
  writeFileSync(join(dir,'journal.html'),doc)
  console.log(JSON.stringify(report,null,2))
}
