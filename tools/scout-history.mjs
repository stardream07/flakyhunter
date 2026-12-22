import { offlineEnv, tirionExecutable } from '../src/child-env.mjs'
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function lastScoutReply(record) {
  const steps = record?.steps
  if (!Array.isArray(steps)) throw Error('No readable steps in Scout export.')
  const message = step => {
    if (typeof step.message === 'string') return step.message
    if (Array.isArray(step.message)) return step.message.map(part=>part?.text ?? '').join('')
    return ''
  }
  const prompts = steps.filter(step=>step.source==='user')
  if (prompts.length!==1 || !message(prompts[0]).includes('function inferReplay(rows)'))
    throw Error('Could not confirm a single Scout prompt. No draft selected.')
  const last = steps.at(-1)
  if (last.source!=='agent' || last.tool_calls?.length || !message(last).trim())
    throw Error('No final agent text in Scout export.')
  return message(last)
}

export function recoverScout(outputDir) {
  const drafts = readdirSync('runs',{withFileTypes:true})
    .filter(entry=>entry.isDirectory() && /^scout-draft-[a-z0-9_-]{6}$/i.test(entry.name))
    .map(entry=>({name:entry.name,time:statSync(join('runs',entry.name)).birthtimeMs}))
    .sort((a,b)=>b.time-a.time)
  if (!drafts.length || drafts[0].time===drafts[1]?.time)
    throw Error('No unique latest Scout draft folder.')
  const cwd = resolve('runs',drafts[0].name)
  const saved = join(cwd,'reply.txt')
  if (existsSync(saved)) return readFileSync(saved,'utf8')
  function session(command,...args) {
    const result = spawnSync(tirionExecutable(),['sessions',command,...args,'--json'],
      {cwd,env:offlineEnv(),encoding:'utf8',timeout:20000,maxBuffer:2000000})
    if (result.error || result.status!==0) throw Error('Local Tirion sessions '+command+' failed.')
    let record
    try { record=JSON.parse(result.stdout) } catch { throw Error('Unreadable Tirion session result.') }
    if (record?.command!=='sessions.'+command || !record.data) throw Error('Unexpected session metadata.')
    return record.data
  }
  let matches = session('list','--cwd',drafts[0].name,'--status','completed')
  // Some installations bind the session to the project root instead of the child directory.
  if (Array.isArray(matches) && !matches.length && drafts.length===1)
    matches = session('list','--query','function inferReplay(rows)','--status','completed','--repo',resolve('.'))
  if (!Array.isArray(matches) || matches.length!==1 || !/^sess_[a-f0-9]+$/i.test(matches[0]?.id))
    throw Error('No unique completed Tirion session for the latest Scout draft.')
  const id = matches[0].id
  const file = resolve(outputDir,'session.html')
  const report = session('export',id,'--html','--no-tool-outputs','--output',file)
  console.log('Private session for local review only:',join(outputDir,'session.html'))
  if (report.id!==id || report.redaction?.status!=='complete' || report.atif?.partial)
    throw Error('Incomplete local export. No code selected.')
  const path = join(file+'.atif','trajectory.json')
  if (!existsSync(path)) throw Error('No exported trajectory. Review the private session locally.')
  let record
  try { record=JSON.parse(readFileSync(path,'utf8')) } catch { throw Error('Unreadable Scout export.') }
  return lastScoutReply(record)
}
