import ts from 'typescript'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { offlineEnv, tirionExecutable } from '../src/child-env.mjs'
import { completedText } from '../src/results.mjs'
import { recoverScout } from './scout-history.mjs'
import { draftSource, prompt, replySummary } from './scout-source.mjs'

if (process.env.TIRION_OFFLINE !== '1' || process.env.OLLAMA_HOST !== '127.0.0.1:11434')
  throw Error('Use night-windows.ps1 -Mode ScoutDraft in offline mode.')
if (!process.stdin.isTTY) throw Error('Use an interactive terminal.')
mkdirSync('runs',{recursive:true})
const recovering = process.argv[2]==='--recover'
const dir = mkdtempSync(join('runs',recovering?'scout-review-':'scout-draft-'))
const draft = join(dir,'select-replay.mjs')

function request() {
  console.log('Requesting JavaScript from local Tirion. Limit: 4 minutes. No file tools required.')
  const start = Date.now()
  const args = ['--mode','ask','--timeout','240','--prompt',prompt,
    '--format','result-json','--prompt-permission-mode','fail-on-ask']
  return new Promise((resolve,reject)=>{
    const proc = spawn(tirionExecutable(),args,{cwd:dir,env:offlineEnv(),stdio:['ignore','pipe','pipe']})
    const deadline = setTimeout(()=>{
      cleanup()
      proc.kill()
      proc.stdout.destroy()
      proc.stderr.destroy()
      reject(Error('Tirion timeout. No retry made.'))
    },250000)
    const timer = setInterval(()=>console.log('Waiting for Tirion',Math.floor((Date.now()-start)/1000),'seconds'),15000)
    function cleanup() { clearInterval(timer); clearTimeout(deadline) }
    let stdout = '', overflow = false
    proc.stdout.setEncoding('utf8')
    proc.stdout.on('data',part=>{
      if (overflow) return
      stdout += part
      if (stdout.length>2000000) { overflow=true; proc.kill() }
    })
    proc.stderr.resume()
    proc.on('error',error=>{ cleanup(); reject(error) })
    proc.on('close',(status,signal)=>{
      cleanup()
      if (overflow) reject(Error('Tirion reply exceeded the local limit'))
      else resolve({stdout,status,signal})
    })
  })
}

function node(args) {
  const env = process.env.SystemRoot ? {SystemRoot:process.env.SystemRoot} : {}
  const result = spawnSync(process.execPath,args,{env,stdio:'ignore',timeout:30000})
  if (result.error || result.status!==0) throw Error('Draft check failed. Inspect '+draft)
}

try {
  const reply = recovering ? recoverScout(dir) : completedText(await request())
  const saved = join(dir,'reply.txt')
  writeFileSync(saved,reply,{flag:'wx',mode:0o600})
  console.log('Private reply saved locally:',saved)
  console.log(replySummary(reply))
  const source = draftSource(reply)
  const parsed = ts.createSourceFile(draft,source,ts.ScriptTarget.Latest,false,ts.ScriptKind.JS)
  if (parsed.parseDiagnostics.length || parsed.statements.length !== 2 ||
      !parsed.statements.every((item,i)=>ts.isFunctionDeclaration(item) &&
        item.name?.text === ['selectReplay','inferReplay'][i] && item.body))
    throw Error('Expected only the two Scout functions. No code executed.')
  writeFileSync(draft,source,{flag:'wx'})
  node(['--check',draft])
  console.log('Open this file as text and review it before testing:',draft)
  console.log('Expect only input validation and replay logic. Reject unexpected operations.')
  const reader = createInterface({input:process.stdin,output:process.stdout})
  let answer
  try { answer = await reader.question('Type TEST to test this private draft only. Enter skips: ') }
  finally { reader.close() }
  if (answer.trim() === 'TEST') {
    if (readFileSync(draft,'utf8') !== source) throw Error('Draft changed during review')
    node(['tools/check-scout.mjs','--reviewed-draft',basename(dir)])
    if (readFileSync(draft,'utf8') !== source) throw Error('Draft changed during validation')
    console.log('Draft passed. The tracked selector is unchanged.')
  } else {
    console.log('Draft kept locally without execution.')
    process.exitCode=2
  }
} catch (error) {
  if (error.code) console.error('Local file or process error. Keep the draft private and review the run folder.')
  else console.error(error.message)
  process.exitCode=1
}
