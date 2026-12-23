// Offline sound mix for the 128-second Momo cut. Run with Node on Windows.
// Creates a new temporary folder. Add --publish-log to audit and share only the explicitly approved public log.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const {execFileSync} = require('node:child_process')
const rate = 24000
const seconds = 128
const cues = [
  [0.45,"A hundred rupees. Run the same test again, and it's eighty. Momo, where did twenty rupees go?"],
  [8.2,"Here's the clue. The coupon test takes twenty percent off. The next test inherits that same cart."],
  [16.2,"Run the price test first, and it passes. Run it alone, and it passes too."],
  [23.2,"Meet our two Omega agents. Scout repeats both orders twice. Smith reviews the evidence and recommends a fresh cart."],
  [32.2,"What if the same order fails in two different ways? A Tirion example taught us when Scout should stop guessing."],
  [40.2,"Here we're planning the morning report in Tirion. Which batch should a developer open first?"],
  [48.6,"Back to the cart. Momo reuses Tirion's earlier choice in a scratch copy. Each test now gets its own cart."],
  [57.2,"Here's the proof. Replay the exact order that lost twenty rupees. The price is back to a hundred. Every assertion stays."],
  [66.25,"Could Momo survive a crash? This reconstruction shows a separate test. We stop the worker just after it saves result five."],
  [76.25,"Watch where it picks up. Six. The first five results survive, and every remaining order runs exactly once."],
  [86.25,"Each column is a batch. Pink squares show failures before the fix. In six hours, the agents verified twenty four batches without human input."],
  [97.2,"Across the full night, all one hundred and forty three failing orders passed on replay. The proposed fix passed six thousand seven hundred and twenty checks."],
  [108.25,"The morning report pairs each failure with its replay. Sonar Cube passed on the main branch. The patch still needs its own check, and your review."],
  [119.4,"So where did twenty rupees go? A coupon, one test too early. That's Flakehunter."]
]

// System.Speech uses installed desktop voices. Text arrives as JSON, never as commands.
const speech = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$data = [Console]::In.ReadToEnd() | ConvertFrom-Json
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $english = @($voice.GetInstalledVoices() | Where-Object {
    $_.Enabled -and $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq 'en'
  } | Sort-Object { $_.VoiceInfo.Gender -ne 'Female' })
  if (!$english.Count) { throw 'No installed English desktop voice found.' }
  $voice.SelectVoice($english[0].VoiceInfo.Name)
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(24000,
    [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
    [System.Speech.AudioFormat.AudioChannel]::Mono)
  foreach ($line in $data) {
    for ($speed = 0; $speed -le 6; $speed++) {
      $stream = New-Object System.IO.MemoryStream
      try {
        $voice.Rate = $speed
        $voice.SetOutputToAudioStream($stream, $format)
        $voice.Speak($line.words)
        $voice.SetOutputToNull()
        $bytes = $stream.ToArray()
      } finally { $stream.Dispose() }
      if ($bytes.Length -le $line.limit) { break }
    }
    if (!$bytes.Length -or $bytes.Length -gt $line.limit) { throw 'Voice could not fit scene.' }
    [Console]::WriteLine([Convert]::ToBase64String($bytes))
  }
} finally { $voice.Dispose() }
`
function recordLines() {
  const lines = cues.map(([at,words],i)=>({
    words,limit:Math.floor(((cues[i+1]?.[0] ?? seconds)-at-0.45)*rate)*2
  }))
  const shell = path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const result = execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',speech], {
    input:JSON.stringify(lines),encoding:'ascii',maxBuffer:16000000,windowsHide:true,timeout:150000
  })
  const clips = result.trim().split(/\r?\n/).map(s=>Buffer.from(s,'base64'))
  if (clips.length!==lines.length || clips.some((b,i)=>b.length<4800 || b.length%2 || b.length>lines[i].limit))
    throw Error('Incomplete Windows narration. No video changed.')
  return clips
}

function soundtrack(clips) {
  const a = new Float32Array(seconds*rate)
  clips.forEach((b,i)=>{
    let peak = 1
    for(let j=0;j<b.length;j+=2) peak=Math.max(peak,Math.abs(b.readInt16LE(j)))
    for(let j=0;j<b.length;j+=2) a[Math.round(cues[i][0]*rate)+j/2]=b.readInt16LE(j)*0.81/peak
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
    note(s,c[0],3.9,0.026)
    ;[1,2,3,2,1,3].forEach((n,k)=>note(s+[0,0.75,1.5,2,2.75,3.5][k],c[n],0.88,0.016))
  }
  note(8,370,0.22,0.05,-590)
  note(48,230,0.23,0.075,4300)
  note(48.18,1174.66,0.76,0.065)
  note(48.19,1760,0.46,0.035)
  note(66,440,0.37,0.065,-940)
  for(const s of [57,76,97,119]) [523.25,659.25,783.99].forEach((h,i)=>note(s+i*0.12,h,0.64,0.046))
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
function studio(pair) {
  // Keep badges in the sky, above Momo. Leave the original planning clip untouched.
  const mint='#93ffdb', rose='#ff9ab6', gold='#ffdc89'
  function overlay(t) {
    function panel(start,end,x,y,w,h,color,paint) {
      if(t<start || t>=end) return
      const fade=Math.min(1,(t-start)*4,(end-t)*4)
      ctx.save()
      ctx.globalAlpha=fade
      ctx.translate(x,Math.round(y+12*(1-fade)))
      ctx.fillStyle='#090c24f2'
      ctx.fillRect(0,0,w,h)
      ctx.fillStyle=color
      ctx.fillRect(0,0,5,h)
      paint(t-start)
      ctx.restore()
    }
    function label(value,x,y,size,color) {
      ctx.font='bold '+size+'px "Segoe UI",sans-serif'
      ctx.fillStyle=color
      ctx.fillText(value,x,y)
    }
    const reels=[
      [8.45,15.9,'SHARED CART','Coupon  \u2192  Price','\u20b980',rose],
      [16.4,22.9,'CONTROL','Price  \u2192  Coupon','\u20b9100',mint],
      [57.45,65.7,'FRESH CART','Coupon  \u2192  Price','\u20b9100',mint]
    ]
    for(const [from,to,k,v,n,color] of reels) panel(from,to,45,86,395,101,color,age=>{
      label(k,22,32,17,color)
      label(v,22,75,27,'#f5f3ff')
      if(age>1.4) label(n,274,76,33,color)
    })
    panel(23.4,31.7,45,86,402,100,mint,age=>{
      label('OMEGA     /     LOCAL REVIEW',20,33,17,mint)
      label(age<3.8?'Scout   /   Replay both orders':'Smith   /   Check the cause',20,75,25,'#f5f3ff')
    })
    panel(66.4,75.9,45,86,380,100,gold,age=>{
      label('RECOVERY TEST    /    SAVED',20,33,17,gold)
      for(let i=0;i<5;i++) {
        ctx.fillStyle=age>i*0.45?mint:'#464467'
        ctx.fillRect(21+i*45,52,35,29)
        label(String(i+1),32+i*45,74,19,'#0a0c25')
      }
      if(age>2.9) label('STOP',267,76,25,rose)
    })
    panel(76.3,85.65,45,86,380,100,mint,age=>{
      label('RESTORED    /    FIRST NEW ORDER',20,33,17,mint)
      label('01 - 05   \u2713',20,75,28,'#c6c4e5')
      label(age<3?'  \u2192   06':'  \u2192   06 ... 30',171,75,28,mint)
    })
    if(pair) panel(108.45,118.6,45,86,465,145,mint,age=>{
      label('NIGHT LOG   /   SEED '+pair.seed+'   /   UTC',22,31,18,mint)
      label(pair.before+'     \u20b980       Failed',22,76,26,rose)
      if(age>1.6) label(pair.after+'     \u20b9100     Passed',22,117,26,mint)
    })
  }

  const byId = id=>document.getElementById(id)
  const video=byId('source'), listen=byId('listen'), input=byId('pick')
  const go=byId('go'), status=byId('status'), save=byId('save'), preview=byId('preview')
  const canvas=byId('canvas'), ctx=canvas.getContext('2d')
  let source
  function select(url) {
    if(source) URL.revokeObjectURL(source)
    source=url
    go.disabled=true
    video.onloadeddata=()=>{
      if(video.videoWidth!==1280 || video.videoHeight!==720 ||
        (Number.isFinite(video.duration) && Math.abs(video.duration-128)>0.9)) {
        status.textContent='Choose the 128-second 720p version with the planning clip.'
        return
      }
      status.textContent='Ready. Press Render and keep this tab visible for 2 minutes and 8 seconds.'
      go.disabled=false
    }
    video.onerror=()=>{status.textContent='Select the original WebM from your Downloads.'}
    video.src=url
  }
  input.onchange=()=>{if(input.files[0]) select(URL.createObjectURL(input.files[0]))}
  async function render() {
    let audio,stream,rec,sound,frame,watchdog,fail=''
    const chunks=[]
    const hidden=()=>{if(document.hidden) finish('Tab hidden. Keep this window visible while rendering.')}
    let done=false, cleaned=false
    function finish(reason) {
      if(done) return
      done=true
      fail=reason
      cancelAnimationFrame(frame)
      clearTimeout(watchdog)
      document.removeEventListener('visibilitychange',hidden)
      video.pause()
      video.onended=null
      if(sound) { try { sound.stop() } catch {} }
      if(rec?.state==='recording') rec.stop()
      else cleanup()
    }
    function cleanup() {
      if(cleaned) return
      cleaned=true
      stream?.getTracks().forEach(t=>t.stop())
      audio?.close()
      input.disabled=go.disabled=false
      listen.hidden=false
      if(fail || !chunks.length) {
        status.textContent=fail || 'No video recorded. Retry in Edge or Chrome.'
        return
      }
      const blob=new Blob(chunks,{type:'video/webm'})
      save.href=URL.createObjectURL(blob)
      save.download='Momo-Narrated-'+Date.now()+'.webm'
      save.hidden=preview.hidden=false
      preview.src=save.href
      status.textContent='Play the new video below to check sound and timing, then save it.'
      save.click()
    }
    try {
      go.disabled=input.disabled=true
      preview.pause()
      preview.hidden=save.hidden=true
      if(save.href) URL.revokeObjectURL(save.href)
      listen.pause()
      listen.hidden=true
      status.textContent='Preparing the soundtrack...'
      audio=new AudioContext()
      await audio.resume()
      const samples=Uint8Array.from(atob(listen.src.split(',')[1]),c=>c.charCodeAt(0))
      sound=audio.createBufferSource()
      sound.buffer=await audio.decodeAudioData(samples.buffer)
      const bus=audio.createMediaStreamDestination()
      sound.connect(bus)
      sound.connect(audio.destination)
      const mimeType=['video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
      if(!mimeType) throw Error('Use Edge or Chrome with WebM recording support.')
      stream=canvas.captureStream(24)
      stream.addTrack(bus.stream.getAudioTracks()[0])
      rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:5200000,audioBitsPerSecond:128000})
      rec.ondataavailable=e=>{if(e.data.size) chunks.push(e.data)}
      rec.onstop=cleanup
      rec.onerror=()=>finish('Encoder stopped. Close other load-heavy apps and retry.')
      if(video.currentTime>0) video.currentTime=0
      await video.play()
      ctx.drawImage(video,0,0,1280,720)
      rec.start(1000)
      const zero=audio.currentTime
      sound.start(zero)
      document.addEventListener('visibilitychange',hidden)
      watchdog=setTimeout(()=>finish('Playback stalled. Retry in a visible tab.'),135000)
      video.onended=()=>{
        const elapsed=audio.currentTime-zero
        finish(Math.abs(elapsed-128)<1 && Math.abs(video.currentTime-128)<1 ? '' : 'The video length did not match the 128-second soundtrack.')
      }
      function tick() {
        if(done) return
        const elapsed=audio.currentTime-zero
        if(Math.abs(elapsed-video.currentTime)>0.8) {
          finish('Playback fell out of sync. Close busy apps and retry.')
          return
        }
        ctx.drawImage(video,0,0,1280,720)
        overlay(video.currentTime)
        status.textContent='Recording locally  /  '+Math.max(0,Math.ceil(128-elapsed))+' seconds left. Keep this tab visible.'
        frame=requestAnimationFrame(tick)
      }
      tick()
    } catch(e) {finish('Could not record. '+e.message)}
  }
  go.onclick=render
}
function page(wav,pair) {
  return `<!doctype html><html lang="en"><meta charset="utf-8">
<title>Momo | The sound edit</title>
<style>
body{background:#0a0a1d;color:#f5efff;font:18px/1.45 system-ui;max-width:900px;margin:3vh auto;padding:0 22px}
h1{font-size:32px;color:#ffda84;margin:8px 0}strong{color:#94ffdb;font:700 14px monospace}
button,a{background:#94ffdb;color:#110d25;padding:12px 20px;border:0;border-radius:8px;font:bold 16px system-ui;cursor:pointer}
button:disabled{opacity:.45}video,audio{width:100%;border-radius:12px;margin:12px 0}video{max-height:52vh}
p{color:#c9c6e9}input{max-width:380px}section{display:flex;align-items:center;gap:20px;flex-wrap:wrap}
body:has(#preview:not([hidden])) #source{display:none}</style>
<strong>FLAKEHUNTER &nbsp; / &nbsp; SOUND STUDIO &nbsp; &middot; &nbsp; 02:08</strong>
<h1>Momo and the &#8377;20 mystery</h1>
<audio id="listen" controls src="data:audio/wav;base64,${wav.toString('base64')}"></audio>
<section><label>Silent WebM &nbsp;<input type="file" id="pick" accept="video/webm"></label>
<button id="go" disabled>Render with sound</button><a id="save" hidden>Save video</a></section>
<p id="status" role="status">Choose the silent 2:08 WebM with Tirion at 0:40. Listen to the soundtrack above.</p>
<video id="source" preload="auto" muted playsinline></video>
<canvas id="canvas" width="1280" height="720" hidden></canvas>
<video id="preview" controls playsinline hidden></video>
<strong>LOCAL ONLY &nbsp; / &nbsp; WINDOWS VOICE + ORIGINAL SCORE &nbsp; / &nbsp; NO UPLOAD</strong>
<script>(${studio.toString()})(${JSON.stringify(pair??null)})</script></html>`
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
      check(safe.has(item) || /^(scout|reproduce|verify)-[1-9]\d?$/.test(item) ||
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
  const ids=fs.readdirSync('runs',{withFileTypes:true}).filter(e=>e.isDirectory() && /^final-20261222-\d{6}$/.test(e.name))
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
    return execFileSync('git',args,{cwd:dir,windowsHide:true,encoding:'utf8',timeout:90000,
      maxBuffer:4000000,stdio:['ignore','pipe','ignore']})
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

function main() {
  let record
  if(process.argv.includes('--publish-log')) {
    try {
      record=audited()
      console.log('Validated 28 batches, 24 in six hours. Publishing only runs/night-log.json.')
      const sha=publish(record.body)
      console.log('Online:',sha.slice(0,7),'https://github.com/stardream07/flakyhunter/blob/main/runs/night-log.json')
    } catch(error) {
      const reason=error instanceof Error && !('cmd' in error) ? error.message : 'Check the GitHub sign-in and public main.'
      console.log('Log publication unconfirmed.',reason.slice(0,150))
    }
  }
  console.log('Building Momo narration with Windows desktop speech...')
  const wav=soundtrack(recordLines())
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'momo-audio-'))
  const out=path.join(dir,'studio.html')
  fs.writeFileSync(path.join(dir,'soundtrack.wav'),wav,{flag:'wx'})
  fs.writeFileSync(out,page(wav,record?.pair),{flag:'wx'})
  console.log('Open in Edge or Chrome:',out)
  const shell=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  execFileSync(shell,['-NoProfile','-NonInteractive','-Command','Invoke-Item -LiteralPath $env:MOMO_PAGE'],
    {env:{...process.env,MOMO_PAGE:out},windowsHide:true})
}
if(require.main===module) main()
