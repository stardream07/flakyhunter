// Windows x64. This is a stand-alone local export for the original 2:08 silent WebM.
// No recording or external inference. --publish-log separately publishes only the approved, audited log.
// The first run downloads free CPU speech dependencies and public model weights.
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const {execFileSync}=require('node:child_process')
const {createRequire}=require('node:module')
const rate=24000, seconds=128
const lines=[
  [0.45,"One test. Two prices. Where did those twenty rupees go?"],
  [8.32,"The coupon test saves twenty percent. It also leaves a discount in the cart."],
  [16.25,"Put the price test first, and it passes. Run it alone? Same result."],
  [23.3,"Two Omega agents take over. Scout replays both orders. Smith checks the evidence and spots the shared cart."],
  [32.25,"What if the same order fails two ways? A Tirion example helped us test when Scout should abstain."],
  [40.3,"Here, we're asking Tirion which problems should come first in the morning report."],
  [48.6,"Momo applies an earlier choice from Tirion. In a scratch copy, each test gets a fresh cart."],
  [57.3,"Now replay the exact order that failed. A hundred rupees. All eight checks still run."],
  [66.4,"Can Momo survive a crash? Here's a reconstruction of a separate test. Right after result five, we kill the worker."],
  [76.35,"Watch the restart. Order six. Omega kept the first five results. Every remaining order runs just once."],
  [86.4,"Each pink square is a failed test order. While we were away, the agents verified twenty four batches in six hours."],
  [97.35,"By morning, every failing order passed on replay. That's a hundred and forty three cases, with the same tests and a fresh cart."],
  [108.4,"The report pairs each failure with its replay. Sonar Cube passed on main. The proposed fix still needs a quality check and human review."],
  [119.45,"The missing twenty rupees? A coupon, one test too early. That's Flakehunter."]
]
const shell=()=>path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
function choose() {
  const dir=path.join(os.homedir(),'Downloads')
  if(fs.existsSync(dir)){
    const match=fs.readdirSync(dir).filter(s=>/^Flakehunter-The-20-Rupee-Mystery-\d+6126021\.webm$/i.test(s))
    if(match.length===1) return path.join(dir,match[0])
  }
  const file=execFileSync(shell(),['-NoProfile','-STA','-Command',
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $p=New-Object System.Windows.Forms.OpenFileDialog; $p.Title='Pick the ORIGINAL silent 2 minute 8 second Flakehunter WebM'; $p.Filter='WebM|*.webm'; if($p.ShowDialog() -eq 'OK'){[Console]::Write($p.FileName)}"],
    {encoding:'utf8',windowsHide:true}).trim()
  if(!file || !fs.statSync(file).isFile() || !/\.webm$/i.test(file)) throw Error('No original video selected.')
  return file
}
function prepare(dir) {
  const local=createRequire(path.join(dir,'package.json'))
  if(!fs.existsSync(path.join(dir,'ready'))){
    console.log('1/4  Setting up free local speech and video tools in an isolated folder...')
    if(!fs.existsSync(path.join(dir,'package.json'))) fs.writeFileSync(path.join(dir,'package.json'),'{"private":true}',{flag:'wx'})
    execFileSync(shell(),['-NoProfile','-NonInteractive','-Command',
      "& npm.cmd install --ignore-scripts --no-fund --no-audit --fetch-retries=1 --registry=https://registry.npmjs.org kokoro-js@1.2.1 '@ffmpeg-installer/win32-x64@4.1.0'; exit $LASTEXITCODE"],
      {cwd:dir,stdio:'inherit',windowsHide:true})
    fs.writeFileSync(path.join(dir,'ready'),'ok',{flag:'wx'})
  }
  const ff=path.join(dir,'node_modules','@ffmpeg-installer','win32-x64','ffmpeg.exe')
  if(!fs.statSync(ff).isFile()) throw Error('Local video encoder missing.')
  return {ff,local}
}
function pcm(samples) {
  if(!samples || samples.length<rate/2 || samples.length>rate*22) throw Error('Unexpected line duration.')
  let peak=0
  for(const s of samples) {
    if(!Number.isFinite(s)) throw Error('Bad audio sample')
    peak=Math.max(peak,Math.abs(s))
  }
  if(peak<0.004) throw Error('Missing speech')
  let first=0,last=samples.length
  while(first<last && Math.abs(samples[first])<peak*0.004)first++
  while(last>first && Math.abs(samples[last-1])<peak*0.004)last--
  first=Math.max(0,first-1440)
  last=Math.min(samples.length,last+2400)
  const out=Buffer.alloc((last-first)*2)
  for(let i=first;i<last;i++) {
    const fade=Math.min(1,(i-first)/300,(last-i-1)/450)
    out.writeInt16LE(Math.round(28000*fade*samples[i]/peak),(i-first)*2)
  }
  return out
}
async function speech(local,dir,ff) {
  const parts=[]
  let voice
  for(const [i,[at,text]] of lines.entries()) {
    const file=path.join(dir,'take-'+i+'.pcm')
    if(!fs.existsSync(file)) {
      const marker=file+'.started'
      if(fs.existsSync(marker)) throw Error('Unconfirmed speech take '+(i+1)+'. Stopping without repeating it.')
      if(!voice){
        console.log('2/4  Loading the local CPU voice. First use downloads the model weights...')
        const {KokoroTTS}=local('kokoro-js')
        voice=await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'cpu'})
      }
      console.log('Speaking scene '+(i+1)+' of '+lines.length)
      fs.writeFileSync(marker,text,{flag:'wx'})
      const answer=await voice.generate(text,{voice:'af_heart',speed:1})
      if(answer.sampling_rate!==undefined && answer.sampling_rate!==rate) throw Error('Unexpected speech sample rate')
      const data=pcm(answer.audio)
      fs.writeFileSync(file+'.tmp',data,{flag:'wx'})
      fs.renameSync(file+'.tmp',file)
    }
    let b=fs.readFileSync(file)
    const window=(lines[i+1]?.[0]??seconds)-at-0.35
    const ratio=b.length/(rate*2*window)
    if(ratio>1) {
      // Fit only genuine overhang, with pitch-preserving time correction. Never cut words.
      if(ratio>1.32) throw Error('Voice too long for scene '+(i+1))
      b=execFileSync(ff,['-hide_banner','-loglevel','error','-f','s16le','-ar','24000','-ac','1','-i','pipe:0',
        '-af','atempo='+(ratio*1.015).toFixed(5),'-f','s16le','pipe:1'],{input:b,maxBuffer:2000000,windowsHide:true})
    }
    if(b.length<rate || b.length%2 || b.length>2*rate*(window+0.15)) throw Error('Timing check failed in scene '+(i+1))
    parts.push(b)
  }
  return parts
}
async function checkLinks() {
  // Anonymous HTTPS only. Never read a Sonar or GitHub token.
  const key='stardream07_flakyhunter'
  let res
  try {
    res=await fetch('https://sonarcloud.io/api/qualitygates/project_status?projectKey='+key+'&branch=main',
      {redirect:'error',signal:AbortSignal.timeout(10000)})
    const state = res.ok && (await res.json()).projectStatus?.status
    if(state) console.log('Sonar anonymous gate:',state,'https://sonarcloud.io/dashboard?id='+key+'&branch=main')
    else console.log('Sonar anonymous access unconfirmed. HTTP',res.status,'Check project visibility on sonarcloud.io.')
  } catch { console.log('Could not check signed-out Sonar access.') }
}
// Validate the original non-recovered window and a matching reviewed export.
// Never publish a file from disk directly. Only serialize audited, allowlisted fields.
const base='545f55ce921c161a210a17c3b1687f0f56d98b2e'
const repository='https://github.com/stardream07/flakyhunter.git'
const logPath='runs/night-log.json'
const check=(ok,msg)=>{if(!ok) throw Error(msg)}
function screen(value) {
  const safe=new Set(['verified','Tirion reuse','Not inferred from timestamps','pending',
    'coupon','price','empty','sum','free','round','zero','quantity',
    'a6cca3f8496a80c6e1446ed1a817e23c4dc54973'])
  function walk(item) {
    if(item===null || typeof item==='boolean' || Number.isSafeInteger(item)) return
    if(typeof item==='string') {
      check(safe.has(item) || /^(?:scout-(?:[1-9]|10)|reproduce-[0-4]|verify-(?:[1-9]|[12][0-9]|30))$/.test(item) ||
        /^2026-12-22T\d\d:\d\d:\d\d\.\d{3}Z$/.test(item),'Unexpected text in evidence. Nothing sent.')
      return
    }
    check(typeof item==='object','Unexpected evidence field')
    Object.values(item).forEach(walk)
  }
  walk(value)
}
function audited() {
  const {readShift,checkShift}=require('./demo.mjs')
  const ids=fs.readdirSync('runs',{withFileTypes:true}).filter(e=>e.isDirectory() && /^final-20261222-\d{6}$/.test(e.name) && fs.existsSync(path.join('runs',e.name,'handover','morning.json')))
  check(ids.length===1,'Expected one final December 22 window.')
  const run=readShift(ids[0].name)
  checkShift(run)
  const body=JSON.stringify(run)
  const found=fs.readdirSync('runs',{withFileTypes:true}).some(entry=>{
    if(!entry.isDirectory() || !/^release-[a-zA-Z0-9]{6}$/.test(entry.name)) return false
    const file=path.join('runs',entry.name,'night-log.json')
    try {
      return fs.lstatSync(file).isFile() && JSON.stringify(JSON.parse(fs.readFileSync(file,'utf8')))===body
    } catch { return false }
  })
  check(found,'No matching saved release log. Nothing sent.')
  screen(run)
  const events=run.rows[0].events
  const bad=events.slice(0,10).find(e=>!e.pass)
  const good=events.slice(15).find(e=>e.pass && e.seed===bad.seed && e.order.join()===bad.order.join())
  check(good && run.rows.length===28 && run.rows.every(r=>r.events.length===45),'Unexpected replay evidence')
  const pair={seed:bad.seed,before:bad.ended.slice(11,19),after:good.ended.slice(11,19)}
  return {pair,body:JSON.stringify(run,null,2)+'\n'}
}

// Explicit opt-in only. Use a fresh disposable checkout, never the owner's index.
// A normal fast-forward push cannot overwrite concurrent work.
function publish(body) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'momo-log-'))
  function git(...args) {
    try {
      return execFileSync('git',args,{cwd:dir,encoding:'utf8',timeout:60000,
        maxBuffer:4000000,stdio:['ignore','pipe','pipe']})
    } catch(e) {
      const problem=String(e.stderr??'')
      const hint=/403|denied|authenticat|credentials/i.test(problem)?' (GitHub authentication)':''
      throw Error('Git '+args[0]+' failed'+hint)
    }
  }
  git('clone','--quiet','--depth=1','--single-branch','--branch','main',repository,'.')
  const head=()=>git('rev-parse','HEAD').trim()
  const remote=()=>git('ls-remote','origin','refs/heads/main').split(/\s/)[0]
  const location=path.join(dir,logPath)
  if(fs.existsSync(location)) {
    check(git('show','HEAD:'+logPath)===body,'A different public log already exists.')
    return head()
  }
  check(head()===base && !git('status','--porcelain').trim(),'Main changed. Review it before publishing.')
  fs.mkdirSync(path.dirname(location),{recursive:true})
  fs.writeFileSync(location,body,{flag:'wx'})
  git('-c','core.autocrlf=false','add','-f','--',logPath)
  check(git('diff','--cached','--name-only').trim()===logPath && git('show',':'+logPath)===body,'Stage mismatch')
  git('-c','user.name=stardream07','-c','user.email=233536531+stardream07@users.noreply.github.com',
    'commit','-q','-m','Include the audited December 22-23 UTC execution log [skip ci]')
  const next=head()
  check(git('diff','--name-only',base,next).trim()===logPath && git('show','HEAD:'+logPath)===body &&
    remote()===base,'Unverified commit or remote changed')
  git('push','--quiet','origin','HEAD:refs/heads/main')
  check(remote()===next,'Check GitHub for the published revision.')
  return next
}

function publishIfRequested() {
  if(!process.argv.includes('--publish-log')) return
  let clean
  try {
    clean=audited()
    const sha=publish(clean.body)
    console.log('Confirmed log:',sha.slice(0,7),'https://github.com/stardream07/flakyhunter/blob/main/runs/night-log.json')
  } catch(err) {
    console.log('Log not confirmed:',err.message.slice(0,140))
    if(clean) {
      const folder=fs.mkdtempSync(path.join(os.tmpdir(),'momo-reviewed-'))
      fs.writeFileSync(path.join(folder,'night-log.json'),clean.body,{flag:'wx'})
      console.log('If requested, attach only the verified night-log.json from the opened folder.')
      execFileSync(shell(),['-NoProfile','-NonInteractive','-Command','Invoke-Item -LiteralPath $env:MOMO_LOG_DIR'],
        {env:{...process.env,MOMO_LOG_DIR:folder},windowsHide:true})
    }
  }
}
const cues=lines
function soundtrack(clips) {
  const a = new Float32Array(seconds*rate)
  clips.forEach((b,i)=>{
    let peak = 1
    for(let j=0;j<b.length;j+=2) peak=Math.max(peak,Math.abs(b.readInt16LE(j)))
    for(let j=0;j<b.length;j+=2) a[Math.round(cues[i][0]*rate)+j/2]=b.readInt16LE(j)*0.78/peak
  })
  // Original plucked arpeggio. Drop to silence at the forced stop, resolve at sunrise.
  function note(at,hz,len,volume,slide=0) {
    const start=Math.round(at*rate)
    for(let i=0;i<len*rate && start+i<a.length;i++) {
      const t=i/rate, phase=Math.PI*2*(hz*t+slide*t*t/2)
      const env=Math.min(t*95,1,(len-t)*32)*Math.exp(-3.7*t/len)
      a[start+i]+=volume*env*(Math.sin(phase)+0.18*Math.sin(phase*2.002))
    }
  }
  const chords=[[146.83,220,349.23,440],[116.54,174.61,293.66,440],
    [130.81,196,329.63,392],[110,164.81,261.63,329.63]]
  for(let s=0;s<124;s+=4) {
    if(s===68 || s===72) continue
    const c=s>=108?[174.61,261.63,349.23,440]:chords[(s/4)%4]
    note(s,c[0],3.9,0.021)
    ;[1,2,3,2,1,3].forEach((n,k)=>note(s+[0,0.75,1.5,2,2.75,3.5][k],c[n],0.88,0.012))
  }
  note(8,370,0.22,0.05,-590)
  note(48,230,0.23,0.075,4300)
  note(48.18,1174.66,0.76,0.045)
  note(48.19,1760,0.46,0.035)
  note(66,440,0.37,0.045,-940)
  for(const s of [57,76,97,119]) [523.25,659.25,783.99].forEach((h,i)=>note(s+i*0.12,h,0.64,0.033))
  ;[174.61,349.23,440,523.25,698.46].forEach((h,i)=>note(125.5+i*0.23,h,2.2,0.038))
  const wav=Buffer.alloc(44+a.length*2)
  wav.write('RIFF',0)
  wav.writeUInt32LE(wav.length-8,4)
  wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24)
  wav.writeUInt32LE(rate*2,28)
  wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34)
  wav.write('data',36)
  wav.writeUInt32LE(a.length*2,40)
  for(let i=0;i<a.length;i++) wav.writeInt16LE(Math.round(32767*Math.max(-1,Math.min(1,a[i]))),44+2*i)
  return wav
}

function filters(dir) {
  const font=path.join(process.env.SystemRoot,'Fonts','segoeuib.ttf')
  if(!fs.existsSync(font))return 'fps=24'
  fs.copyFileSync(font,path.join(dir,'voicefont.ttf'),fs.constants.COPYFILE_EXCL)
  const fx=['fps=24']
  function chip(start,end,word,color) {
    const when=":enable='between(t,"+start+','+end+")'"
    fx.push('drawbox=x=46:y=86:w=422:h=68:color=0x080b22@0.94:t=fill'+when)
    fx.push('drawbox=x=46:y=86:w=6:h=68:color='+color+':t=fill'+when)
    fx.push("drawtext=fontfile=voicefont.ttf:text='"+word+"':x=69:y=109:fontsize=25:fontcolor="+color+when)
  }
  const green='0x96ffdf',red='0xff98ad',yellow='0xffdb84'
  chip(9,15.6,'Coupon   >   Price       /       80 INR',red)
  chip(16.8,22.7,'Price   >   Coupon     /     100 INR',green)
  chip(24,27.4,'SCOUT     /     Replay both orders',yellow)
  chip(27.5,31.6,'SMITH     /     Review the cause',green)
  chip(58,65.5,'Coupon   >   Price     /     100 INR',green)
  chip(68.5,75.6,'05   /   Checkpoint saved',yellow)
  chip(77,84.7,'06   /   First order after restart',green)
  chip(109,117.6,'Review needed    /    No merge',yellow)
  return fx.join(',')
}
function encode(ff,source,dir) {
  const run=(args)=>execFileSync(ff,['-nostdin','-n','-hide_banner','-loglevel','error',...args],
    {cwd:dir,windowsHide:true,timeout:600000,maxBuffer:17000000,stdio:['ignore','pipe','pipe']})
  const args=['-i',source,'-i','mix.wav','-map','0:v:0','-map','1:a:0','-map_metadata','-1','-t','128']
  let file='Momo-Final.mp4'
  console.log('4/4  Exporting locally. You can use other windows while this runs.')
  try {
    run([...args,'-vf',filters(dir),'-c:v','libx264','-threads','3','-crf','17','-preset','veryfast',
      '-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-ar','48000','-movflags','+faststart',file])
  } catch {
    console.log('Using the original video frames with the new narration.')
    file='Momo-Final.webm'
    run([...args,'-c:v','copy','-c:a','libopus','-b:a','128k','-ar','48000',file])
  }
  const speech=run(['-i',file,'-map','0:a:0','-ar','24000','-ac','1','-f','s16le','pipe:1'])
  if(Math.abs(speech.length/(rate*2)-seconds)>0.3) throw Error('Output audio length check failed')
  for(let i=0;i<lines.length;i++) {
    const from=Math.floor(lines[i][0]*rate)
    const end=Math.floor((lines[i+1]?.[0]??127.8)*rate)
    let strong=0
    for(let j=from;j<end;j++) if(Math.abs(speech.readInt16LE(j*2))>3500) strong++
    if(strong<300) throw Error('Quiet scene '+(i+1)+'. Check the soundtrack.')
  }
  const check=run(['-i',file,'-ss','126','-map','0:v:0','-frames:v','1','-vf','scale=160:90','-pix_fmt','gray','-f','rawvideo','pipe:1'])
  if(check.length!==14400 || !check.some(n=>n>120)) throw Error('Last scene missing. Select the original video ending in 6126021.')
  return path.join(dir,file)
}

async function main() {
  // Audit and publish independently of soundtrack setup or active synthesis.
  if(process.argv.includes('--log-only')) {
    check(process.argv.includes('--publish-log'),'Use --publish-log with --log-only.')
    publishIfRequested()
    return
  }
  await checkLinks()
  publishIfRequested()
  const src=choose()
  if(process.platform!=='win32'||process.arch!=='x64') throw Error('Use 64-bit Node on Windows.')
  const folder=path.join(os.homedir(),'AppData','Local','MomoStudio','cpu-v1')
  fs.mkdirSync(folder,{recursive:true})
  const {ff,local}=prepare(folder)
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'momo-film-'))
  const last=execFileSync(ff,['-nostdin','-v','error','-i',src,'-ss','126','-frames:v','1','-vf','scale=16:9','-pix_fmt','gray','-f','rawvideo','pipe:1'],{windowsHide:true})
  if(last.length!==144) throw Error('Choose the original 2:08 cut, not the earlier 2:00 clip.')
  const clips=await speech(local,folder,ff)
  console.log('3/4  Mixing fourteen takes, the score and sound effects...')
  fs.writeFileSync(path.join(dir,'mix.wav'),soundtrack(clips),{flag:'wx'})
  const video=encode(ff,src,dir)
  const save=path.join(path.dirname(src),'Momo-Narrated-'+Date.now()+path.extname(video))
  fs.copyFileSync(video,save,fs.constants.COPYFILE_EXCL)
  console.log('Audio and closing frame checks passed. Video:',save)
  execFileSync(shell(),['-NoProfile','-NonInteractive','-Command','Invoke-Item -LiteralPath $env:MOMO_FINISHED'],
    {env:{...process.env,MOMO_FINISHED:save},windowsHide:true})
}
if(require.main===module)main().catch(e=>{
  console.error('Stopped.',e.cmd?'Local setup or encoding failed.':String(e.message).split('\n')[0].slice(0,150))
  process.exitCode=1
})
