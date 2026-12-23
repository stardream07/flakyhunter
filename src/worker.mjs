import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync, copyFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { observe, tirionSelection, reviewOnlyResult } from './results.mjs'
import { systemEnv, offlineEnv, tirionExecutable } from './child-env.mjs'
import { journalData } from './journal.mjs'
import { selectReplay } from './select-replay.mjs'
import { checkOrigin } from './origin.mjs'
import { validateReview } from './crew.mjs'
import { planOrders } from './schedule.mjs'
import { cases, order, seeds, evidence, original, allowed, acceptPatch } from './hunt.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
export const key = process.argv[2] || 'first'
if (!/^[a-z0-9][a-z0-9_-]{0,45}$/i.test(key)) throw Error('Choose a simple run ID')
const live = process.argv.includes('--tirion')
export const team = process.argv.includes('--team')
if ((team || live) && process.env.TIRION_OFFLINE !== '1') throw Error('Use night-windows.ps1 with a local model')
const batchArg = process.argv.slice(3).find(arg => arg.startsWith('--batch='))
const batch = batchArg ? Number(batchArg.slice(8)) : null
const pilot = process.argv.includes('--pilot')
const sample = batch === null ? seeds(30) : planOrders(pilot)[batch]
if (!sample) throw Error('Unknown batch')
const reuse = process.argv.slice(3).find(arg => arg.startsWith('--reuse='))?.slice(8)
if (reuse && (live || !/^[a-z0-9][a-z0-9_-]{0,45}$/i.test(reuse))) throw Error('Invalid patch origin')
const dir = join(root,'runs',key)
export const runDirectory = dir
const scratch = join(dir,'candidate')
const path = name => join(dir,name+'.json')
mkdirSync(dir,{recursive:true})
export const read = name => existsSync(path(name)) ? JSON.parse(readFileSync(path(name),'utf8')) : null
export function write(name,obj) {
  writeFileSync(path(name)+'.tmp',JSON.stringify(obj,null,2))
  renameSync(path(name)+'.tmp',path(name))
}
const fixture = 'src/fixture.mjs'
const copied = [
  'src/child-env.mjs','src/journal.mjs','src/select-replay.mjs','src/origin.mjs','src/local-model.mjs','src/diagnostic.mjs','src/crew.mjs','src/hunt.mjs','fixture/cart.test.ts','src/sonar.mjs','src/results.mjs','src/schedule.mjs',
  ...readdirSync(join(root,'tests')).filter(name=>name.endsWith('.test.ts')).sort().map(name=>'tests/'+name)]
const sources = ['tools/local.toml','index.html',fixture,...copied,'src/worker.mjs','omega.mjs','package.json']
if (existsSync(join(root,'package-lock.json'))) sources.push('package-lock.json')
const source = f => readFileSync(join(root,f),'utf8')
const version = createHash('sha256').update(JSON.stringify([process.version,team,live,pilot,batch,reuse,process.argv[1],...sources.map(source)])).digest('hex')
if (read('session') && read('session').version !== version) throw Error('Inputs changed. Start another run ID.')
if (!read('session')) write('session',{key,version,team,live,batch,reuse,started:new Date().toISOString()})
export const stages = ['scout','reproduce','smith','verify','report']
const validSource = source(fixture).replace(original,allowed)
if (!source(fixture).includes(original)) throw Error('Unexpected baseline fixture')
function log(name,data) {
  const result = {at:new Date().toISOString(),name,...data}
  write(name,result)
  const outcome = result.verdict === 'pass' ? 'pass' : result.verdict === 'fail' ? 'fail' : ''
  console.log(result.at,name,outcome)
  return result
}
function testEnv() {
  return {...systemEnv(),CI:'1'}
}
const vitest = join(root,'node_modules/vitest/vitest.mjs')
function attempt(stage, seed, index, only=false) {
  const id = stage + '-' + index
  if (read(id)) return read(id)
  const patched = stage === 'verify'
  const cwd = patched ? scratch : root
  const selected = only ? ['price'] : order(seed)
  const env = { ...testEnv(), HUNT_SEED:String(seed), HUNT_ONLY:only?'price':'' }
  const output = path(id+'-vitest')
  rmSync(output,{force:true})
  const started = new Date().toISOString()
  const proc = spawnSync(process.execPath,[vitest,
    'run','--dir=fixture','--no-file-parallelism','--retry=0','--reporter=json','--outputFile='+output],
    {cwd,env,timeout:90000,encoding:'utf8'})
  if (proc.error || !existsSync(output))
    throw Error('Vitest stopped for '+id+' '+(proc.error?.code ?? proc.status))
  const row = observe(read(id+'-vitest'),selected,proc.status)
  for (const test of row.checks) {
    if (test.pass) {
      test.expected = cases.find(([name])=>name===test.name)[1]
      test.actual = test.expected
    }
  }
  return log(id,{seed,started,...row,verdict:row.pass?'pass':'fail'})
}
function requestPatch() {
  if (reuse) {
    checkOrigin(root,reuse)
    return allowed
  }
  if (!live) return allowed
  if (read('requested')) throw Error('Interrupted Tirion request. Inspect it before starting a new run.')
  const {rows,solo} = read('reproduce')
  const price = row => row.checks.find(c=>c.name==='price')
  const prompt = [
    'Choose the replacement fixture for the price test. Keep the assertions unchanged.',
    'The current fixture is leaking. It shares one cart and coupon applies a 20% discount.',
    'Price must equal '+price(solo).expected+' under every ordering. Alone it was '+price(solo).actual+'.',
    ...rows.map(row=>{
      const names = row.checks.map(c=>c.name)
      const first = names.indexOf('coupon') < names.indexOf('price') ? 'coupon then price' : 'price then coupon'
      return 'Replay seed '+row.seed+': '+first+' gave '+price(row).actual+' ('+(row.pass?'pass':'fail')+').'
    }),
    'isolated creates a fresh cart before each test. leaking keeps the current shared cart.',
    'Which fixture prevents a previous test changing the price? Answer isolated, leaking or abstain if unsure.'
  ].join('\n')
  const args = ['--mode','ask','--timeout','600','--prompt',
    'Select one factory from the supplied evidence. One word only. Do not use tools or edit files.',
    '--format','result-json','--prompt-permission-mode','fail-on-ask']
  const consultation = join(dir,'consultation')
  mkdirSync(consultation,{recursive:true})
  const contract = 'factory-word-v3'
  const executable = tirionExecutable()
  log('requested',{mode:'tirion',contract})
  const proc = spawnSync(executable,args,
    {cwd:consultation,env:offlineEnv(),input:prompt,encoding:'utf8',timeout:615000})
  let choice
  try { choice = tirionSelection(proc) }
  catch (error) {
    log('declined',{reason:error.message,status:proc.status})
    throw error
  }
  const {factory} = choice
  log('selection',{...choice,status:proc.status,contract})
  if (factory === 'isolated') return 'export const fixture = isolated'
  if (team && reviewOnlyResult(read('requested'),read('selection'))) return null
  if (choice.rejection) throw Error('Tirion answer outside choices')
  throw Error(factory === 'abstain' ? 'Tirion abstained' : 'Tirion kept shared cart')
}
function ensureCandidate() {
  if (read('smith')?.patch !== allowed || readFileSync(join(scratch,fixture),'utf8') !== validSource)
    throw Error('Candidate changed. Refusing verification.')
  for (const f of copied)
    if (readFileSync(join(scratch,f),'utf8') !== source(f)) throw Error('Unexpected change in '+f)
}
function checkDeferral() {
  const request = read('requested')
  const selection = read('selection')
  const approved = validateReview(read('decision'))
  const consistent = approved ? live && reviewOnlyResult(request,selection) :
    !existsSync(path('requested')) && !existsSync(path('selection'))
  if (!team || !consistent || !read('reproduce') || existsSync(scratch) ||
      readdirSync(dir).some(file=>/^(proposal|declined|verify-\d+)[.-]/.test(file)) ||
      ['smith','verify'].some(name=>read(name) && read(name).outcome !== 'deferred'))
    throw Error('Conflicting deferred review evidence')
  return selection
}

function defer(stage) {
  const selection = checkDeferral()
  const verdict = selection?.rejection ? 'Tirion reply rejected. No change applied or tested.' :
    selection ? 'Tirion chose '+selection.factory+'. No change applied or tested.' :
    'Review required. No patch requested, applied or tested.'
  const summary = stage === 'report' ? {session:read('session'),before:read('scout'),
    decision:read('decision'),qualityGate:'Not checked'} : {}
  log(stage,{...summary,outcome:'deferred',selection,verdict})
}

export async function perform(stage) {
  if (read(stage)) return
  const index = stages.indexOf(stage)
  if (index < 0 || (index && !read(stages[index-1]))) throw Error('Bad stage order')
  if (team && index >= stages.indexOf('smith') &&
      (!validateReview(read('decision')) || read('smith')?.outcome === 'deferred' ||
        reviewOnlyResult(read('requested'),read('selection')))) return defer(stage)
  if (stage === 'scout') {
    const rows = sample.slice(0,10).map((s,i)=>attempt(stage,s,i+1))
    if (rows.some(row => row.checks.some(t => !t.pass && (t.actual !== 8000 || t.expected !== 10000))) ||
        !evidence(rows)) throw Error('No matching order dependency')
    const replay = selectReplay(rows)
    if (replay?.suspect !== 'price' || replay.predecessor !== 'coupon' ||
        replay.bad !== rows.find(r=>!r.pass)?.seed || replay.good !== rows.find(r=>r.pass)?.seed)
      throw Error('Replay selector could not confirm the fixture evidence')
    log(stage,{...replay,failures:rows.filter(r=>!r.pass).length,selector:'selectReplay'})
  } else if (stage === 'reproduce') {
    const {bad,good} = read('scout')
    const rows = [bad,good,bad,good].map((s,i)=>attempt(stage,s,i))
    const solo = attempt(stage,bad,4,true)
    if (rows.some(row => row.checks.some(t => !t.pass && (t.actual !== 8000 || t.expected !== 10000))) ||
        !evidence(rows) || !solo.pass) throw Error('Not reproducible')
    log(stage,{rows,solo})
  } else if (stage === 'smith') {
    let patch = read('proposal')?.patch
    if (!patch) {
      const candidate = requestPatch()
      if (candidate === null) return defer(stage)
      if (!acceptPatch(candidate)) {
        log('declined',{reason:'Proposal outside allowed fixture line'})
        throw Error('Rejected proposal. Review required.')
      }
      patch = candidate.trim()
      log('proposal',{patch})
    }
    if (!acceptPatch(patch)) throw Error('Rejected stored patch')
    for (const d of ['src','fixture','tests']) mkdirSync(join(scratch,d),{recursive:true})
    for (const f of copied) copyFileSync(join(root,f),join(scratch,f))
    writeFileSync(join(scratch,fixture),source(fixture).replace(original,patch))
    log(stage,{patch,mode:live?'Tirion':reuse?'Tirion reuse':'preset',reuse,before:original,
      selection:live ? read('selection') : undefined})
  } else if (stage === 'verify') {
    ensureCandidate()
    const first = read('scout').bad
    const verification = [first,...sample.filter(n => n !== first)]
    const rows = verification.map((s,i)=>attempt(stage,s,i+1))
    if (rows.some(row=>!row.pass)) throw Error('Verification failed')
    const suite = spawnSync(process.execPath,[vitest,'run','--dir=tests','--no-file-parallelism','--retry=0'],
      {cwd:scratch,env:testEnv(),timeout:90000,encoding:'utf8'})
    if (suite.error || suite.status !== 0) throw Error('Candidate regression suite failed')
    ensureCandidate()
    log(stage,{passed:rows.length,checks:rows.length*8,suite:'passed'})
  } else {
    ensureCandidate()
    log(stage,{session:read('session'),before:read('scout'),change:read('smith'),after:read('verify'),
      qualityGate:'Not checked',verdict:'Sample passed. Human review required.'})
  }
}
export function finish() {
  const report = read('report')
  if (report?.outcome === 'deferred') {
    checkDeferral()
    console.log('Batch deferred. Inspect the local decision record before retrying.')
    return
  }
  ensureCandidate()
  const data = [...seeds(10).map(s=>read('scout-'+s)),
    ...seeds(5,0).map(i=>read('reproduce-'+i)),
    ...seeds(30).map(s=>read('verify-'+s))]
  if (!report || data.some(r=>!r)) throw Error('Incomplete evidence')
  const json = JSON.stringify(journalData(data,sample)).replaceAll('<','\\u003c')
  const template = source('index.html')
  let method = 'Preset repair'
  if (live) method = 'Tirion'
  else if (reuse) method = 'Tirion reuse'
  const marker = 'id="fh-archive">null'
  if (template.split(marker).length !== 2 || !template.includes('<main id="momo-hunt">'))
    throw Error('Missing journal template markers')
  const doc = template.replace(marker,()=> 'id="fh-archive">'+json)
    .replace('<main id="momo-hunt">','<main id="momo-hunt" data-method="'+method+'">')
  writeFileSync(join(dir,'journal.html'),doc)
  console.log('Batch complete. Review the local report and journal before merging.')
}
