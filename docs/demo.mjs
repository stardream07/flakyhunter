// Private, offline demo production. No model, server, Git writes or public output.
// Run from the project root with node docs/demo.mjs SHIFT_ID
import { readFileSync, writeFileSync, readdirSync, mkdtempSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { systemEnv } from '../src/child-env.mjs'
import { timestamp } from '../src/schedule.mjs'
import { audit } from '../tools/audit.mjs'
import { renderReport } from '../tools/report.mjs'

const read = file => readFileSync(file,'utf8')
function check(ok,message) {
  if (!ok) throw Error(message)
}

function readShift(id) {
  check(/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(id ?? ''),'Supply the finished shift ID')
  const get = name => read(join('runs',id,'handover',name))
  const state = JSON.parse(get('state.json'))
  check(state.identity.key===id && !state.interrupted,'Expected the uninterrupted shift')
  return audit({state,ledger:get('shift.jsonl'),morning:JSON.parse(get('morning.json'))})
}

function checkShift(data) {
  const six = data.firstSixHours
  check(data.revision==='a6cca3f8496a80c6e1446ed1a817e23c4dc54973' &&
    data.timing.start.startsWith('2026-12-22T') && data.timing.end.startsWith('2026-12-22T') &&
    data.eligibleForReview && !data.recovery && data.candidateGate==='pending' &&
    data.tirionRequests===0 && data.rows.every(r=>r.mode==='Tirion reuse') &&
    data.verified===28 && data.baselineFailures===143 && data.orders===840 && data.checks===6720 &&
    six.reachedCutoff && six.gapsOverThreshold===0 && six.verified===24 && six.checks===5760,
    'This demo needs the audited Dec 22–23 shift. Keep other runs separate.')
}

function freshRestart() {
  const existing = new Set(readdirSync('runs'))
  // The preset exercise generates a fresh UUID and terminates only its own worker.
  const output = execFileSync(process.execPath,['tools/recover.mjs'],{
    env:systemEnv(),encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','inherit']
  })
  const created = readdirSync('runs').filter(name=>/^kill-[0-9a-f-]{36}$/.test(name) && !existing.has(name))
  check(created.length===1 && output.includes('Verified 6 through 30 once each. All 240 checks passed.'),
    'Could not identify one successful fresh preset restart')
  const stamps = [5,6,30].map(n=>{
    const entry = JSON.parse(read(join('runs',created[0],'verify-'+n+'.json')))
    check(entry.name==='verify-'+n && entry.verdict==='pass','Unexpected preset result')
    return timestamp(entry.at)
  })
  check(stamps[0]<=stamps[1] && stamps[1]<=stamps[2],'Unexpected preset timestamps')
  return stamps.map(ms=>new Date(ms).toISOString().slice(11,23))
}

function getScene(html) {
  const start = html.indexOf('function makeScene(canvas)')
  const end = html.indexOf('function mount()',start)
  check(start>=0 && end>start,'Cannot locate Momo in index.html')
  const scene = html.slice(start,end)
  check(!scene.toLowerCase().includes('</script'),'Unexpected scene markup')
  return scene
}

function summarize(data,restart) {
  const row = data.rows[0]
  const failed = row.events.slice(0,10).find(e=>!e.pass)
  const fixed = row.events.slice(15).find(e=>e.seed===failed.seed && e.pass)
  check(fixed && failed.order.join()===fixed.order.join(),'Missing matched order')
  const utc = s=>s.slice(11,19)
  return {seed:failed.seed,order:failed.order.join('  /  '),before:utc(failed.ended),after:utc(fixed.ended),
    start:utc(data.timing.start),end:utc(data.timing.end),minutes:Math.floor(data.timing.longest.ms/60000),
    failures:data.rows.map(row=>row.failures),restart}
}

// Captions describe recorded events. Only a separately supplied clip can show a real Tirion session.
export function scenes(d) {
  const [five,six,last] = d.restart
  return [
    [6,'01   /   FLAKEHUNTER','idle','Why did a ₹100 cart cost ₹80?',
      'The same Vitest price check passes on its own.',
      'Momo hunts the test that left a discount behind.','TypeScript   /   8 tests   /   one shared cart'],
    [9,'02   /   OMEGA     +     SCOUT','scan','The coupon ran first.',
      'Seed '+d.seed+'     •     '+d.before+' UTC     •     expected ₹100, received ₹80',
      d.order,'Batch 01   /   recorded baseline order'],
    [8,'03   /   OMEGA     +     SMITH','charge','One change, one suspect.',
      'Scout replayed two orders twice and ran price alone.',
      'Smith checked the evidence and recommended a fresh cart.',
      'Local Qwen 2.5 Coder 3B   /   Ollama'],
    [10,'04   /   SCOUT     •     REGRESSION TEST','scan','Same order. Different failures.',
      'Run 1 passes. Run 2 fails on test001. Run 3 fails on test002.',
      'The order never changed, so Scout has no reason to blame it.',
      'Test input from Tirion   /   expect(selectReplay(rows)).toBe(null)'],
    [9,'05   /   TIRION     +     PILOT CHOICE','strike','Give every test its own cart.',
      '−   export const fixture = leaking',
      '+   export const fixture = isolated',
      'Earlier Tirion choice reused   /   0 new requests   /   scratch copy only'],
    [7,'06   /   MATCHED REPLAY','verify','Same seed. Same order. ₹100.',
      'Seed '+d.seed+'     •     '+d.after+' UTC     •     price passed',
      'All eight assertions stayed intact. The regression suite passed.',
      'Batch 01   /   30 orders × 8 checks'],
    [8,'07   /   SEPARATE PRESET RESTART','blocked','Stop the worker after order 5.',
      five+' UTC     •     verify-5 passed, then the test killed its worker.',
      'Omega kept 10 scans, 5 replays and 5 candidate orders on disk.',
      'Recorded recovery events   /   tools/recover.mjs   /   no model'],
    [9,'08   /   SEPARATE PRESET RESTART','verify','Resume at 6. Keep the first 5.',
      six+' UTC     •     verify-6 passed. The patch and 20 records matched.',
      last+' UTC     •     verify-30 passed. All 240 checks passed.',
      'Same Omega journal   /   steps 6–30 completed once each'],
    [10,'09   /   WINDOWS NIGHT SHIFT','chart','Six hours without intervention.',
      '24 batches finished in six hours. No gap exceeded 17 minutes.',
      d.start+' → '+d.end+' UTC     •     '+d.minutes+' minutes under the local gap limit',
      'Dec 22 UTC   /   owner confirmed hands-off   /   restart exercise excluded'],
    [9,'10   /   MORNING REPORT','chart','143 failures in 280 baseline orders.',
      'All 840 candidate orders passed across 28 batches.',
      '6,720 checks passed. Zero batches deferred.',
      'One bar per batch   /   pink marks baseline failures out of ten'],
    [9,'11   /   HUMAN REVIEW','clear','Momo left the merge to you.',
      'SonarQube passed on a6cca3f, the main revision used for the run.',
      'The scratch change still needs its own quality gate and human review.',
      'Flakehunter   /   no changes merged   /   one trusted sample project']
  ]
}

function player(data) {
  const get = id=>document.getElementById(id)
  const canvas=get('screen'), ctx=canvas.getContext('2d'), art=get('art')
  const pose=makeScene(art), cards=scenes(data)
  const still = cards.reduce((sum,c)=>sum+c[0],0)
  const mint='#8dffda', gold='#ffda84', pale='#f4f1ff', muted='#bbb9df'
  function block(x,y,w,h,color) {
    ctx.fillStyle=color
    ctx.fillRect(x,y,w,h)
  }
  function print(value,x,y,font,color,width=1160) {
    ctx.fillStyle=color
    ctx.font=font
    ctx.fillText(value,x,y,width)
  }
  function chart() {
    const w=39
    data.failures.forEach((n,i)=>{
      const x=94+i*w
      for (let k=0;k<10;k++) block(x,354-24*k,27,19,k<n?'#ff8fa7':'#565786')
      if (i===0 || (i+1)%4===0) print(String(i+1).padStart(2,'0'),x,404,'18px monospace',muted)
    })
    print('BASELINE  /  FAILED ORDERS BY BATCH',94,110,'bold 20px monospace','#ff8fa7')
    print('01 – 24     FIRST SIX HOURS',755,110,'bold 20px monospace',mint)
    block(94,418,24*w-12,4,mint)
    block(94+24*w,418,4*w-12,4,'#7874ab')
  }
  let active=-1
  function draw(i,fraction,video) {
    block(0,0,1280,720,'#100f26')
    ctx.imageSmoothingEnabled=false
    if (video) {
      const scale=Math.min(1220/video.videoWidth,596/video.videoHeight)
      const w=video.videoWidth*scale,h=video.videoHeight*scale
      ctx.imageSmoothingEnabled=true
      ctx.drawImage(video,(1280-w)/2,64+(596-h)/2,w,h)
      print('04   /   TIRION DEVELOPMENT     •     LOCAL CLIP',50,42,'bold 20px monospace',mint)
    } else {
      const [,section,mode,title,a,b,caption]=cards[i]
      if (mode==='chart') chart()
      else {
        if (i!==active) pose(mode)
        ctx.drawImage(art,0,11,400,121,0,62,1280,387)
      }
      active=i
      print(section,54,40,'bold 21px monospace',mint)
      print('MOMO   /   NIGHT SHIFT',950,40,'bold 20px monospace',muted,280)
      print(title,54,510,'bold 48px "Segoe UI",sans-serif',gold)
      print(a,55,564,'28px "Segoe UI",sans-serif',pale)
      print(b,55,605,'28px "Segoe UI",sans-serif',pale)
      print(caption,55,667,'22px "Segoe UI",sans-serif',muted)
    }
    block(0,710,1280,10,'#35325c')
    block(0,710,1280*fraction,10,mint)
  }
  draw(0,0)
  const clip=get('clip'), message=get('status'), save=get('save'), start=get('start')
  let length=0
  get('media').onchange=()=>{
    length=0
    if (clip.src) URL.revokeObjectURL(clip.src)
    const file=get('media').files[0]
    clip.removeAttribute('src')
    clip.hidden=!file
    start.disabled=Boolean(file)
    if (!file) { message.textContent='Draft without development footage.'; return }
    clip.onloadedmetadata=()=>{
      if (!(clip.duration>0 && clip.duration<=40 && clip.videoWidth)) {
        message.textContent='Choose a playable clip of up to 40 seconds or clear the selection.'
        return
      }
      length=clip.duration
      start.disabled=false
      message.textContent='Review the clip for private details before rendering. Audio is omitted.'
    }
    clip.onerror=()=>{message.textContent='Cannot play this clip. Choose a different video.'}
    clip.src=URL.createObjectURL(file)
  }
  start.onclick=()=>{
    if (!canvas.captureStream || !window.MediaRecorder) {
      message.textContent='Canvas recording unavailable. Open this local page in current Chrome or Edge.'
      return
    }
    const type=['video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if (!type) { message.textContent='WebM recording unavailable in this browser.'; return }
    const stream=canvas.captureStream(24)
    const parts=[]
    let recorder
    try { recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4200000}) }
    catch { stream.getTracks().forEach(t=>t.stop()); message.textContent='Cannot start the WebM encoder.'; return }
    const total=still+length, insert=cards.slice(0,4).reduce((s,c)=>s+c[0],0)
    let failed=false, frame, playing=false
    function stop(error) {
      failed=failed||error
      if (recorder.state!=='inactive') recorder.stop()
      cancelAnimationFrame(frame)
      clip.pause()
    }
    const hidden=()=>{if (document.hidden) stop('Recording cancelled. Keep this tab visible and try again.')}
    recorder.ondataavailable=e=>{if(e.data.size) parts.push(e.data)}
    recorder.onerror=()=>stop('The encoder stopped. Try again in a fresh browser tab.')
    recorder.onstop=()=>{
      document.removeEventListener('visibilitychange',hidden)
      stream.getTracks().forEach(t=>t.stop())
      start.disabled=get('media').disabled=false
      clip.controls=true
      if (failed || !parts.length) { message.textContent=failed||'No frames recorded.'; return }
      if (save.href) URL.revokeObjectURL(save.href)
      save.href=URL.createObjectURL(new Blob(parts,{type:'video/webm'}))
      save.download='Flakehunter-'+(length?'review':'draft')+'-'+Date.now()+'.webm'
      save.hidden=false
      message.textContent=length?'Ready for private review.':'Draft ready. Development footage is absent.'
    }
    const begin=performance.now()
    function tick() {
      const t=(performance.now()-begin)/1000
      if (t>=total+2) { stop('Recording fell behind. Keep this tab in front and retry.'); return }
      if (t>=total) { stop(false); return }
      if (length && t>=insert && t<insert+length) {
        if (!playing) {
          playing=true
          clip.currentTime=0
          clip.play().catch(()=>stop('Clip playback failed. Check the local file.'))
        }
        if (clip.readyState>=2) draw(3,t/total,clip)
      } else {
        if (playing && clip.currentTime<length-0.75) {stop('Clip stalled. Preview it fully and try again.');return}
        let seconds=t-(t>=insert+length?length:0),i=0
        while (i<cards.length-1 && seconds>=cards[i][0]) seconds-=cards[i++][0]
        draw(i,t/total)
      }
      message.textContent='Recording locally   •   '+Math.ceil(total-t)+' seconds left. Keep this tab visible.'
      frame=requestAnimationFrame(tick)
    }
    try {recorder.start(1000)}
    catch {stream.getTracks().forEach(t=>t.stop());message.textContent='Recording failed to start.';return}
    clip.pause()
    start.disabled=get('media').disabled=true
    clip.controls=false
    save.hidden=true
    document.addEventListener('visibilitychange',hidden)
    active=-1
    tick()
  }
}

function moviePage(summary,scene) {
  const payload=JSON.stringify(summary).replaceAll('<','\\u003c')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; base-uri 'none'; form-action 'none'">
<title>Flakehunter · Private review</title>
<style>
body{margin:24px auto;padding:0 20px;max-width:960px;background:#0a0a1d;color:#efedff;font:16px/1.5 system-ui}
header,section{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}
h1{font-size:22px;color:#ffda84}a{color:#8dffda}canvas#screen{width:100%;border-radius:12px;border:1px solid #43406c}
button{border:0;border-radius:8px;background:#8dffda;color:#161030;padding:12px;font-weight:bold;cursor:pointer}
button:disabled{opacity:.5}video{width:min(480px,100%)}#status{color:#ffda84}
</style></head><body>
<header><h1>Flakehunter · Private demo</h1><a href="morning.html">Morning report</a><a href="night-log.json">Review UTC log</a></header>
<canvas id="art" width="400" height="144" hidden></canvas>
<canvas id="screen" width="1280" height="720" aria-label="Flakehunter demo"></canvas>
<p>This silent cut uses audited events and a fresh preset restart. It reconstructs their sequence with Momo. It contains no screen capture of Tirion unless you add a real development clip. Check all footage for secrets, paths and private data. Nothing uploads.</p>
<section><label>Reviewed Tirion clip, up to 40 s <input type="file" id="media" accept="video/*"></label>
<button id="start">Render WebM</button><a id="save" hidden>Save video</a></section>
<p id="status" role="status">Ready to make a draft. Keep this tab active during recording.</p>
<video id="clip" muted playsinline controls hidden></video>
<script>
${scene}
${scenes.toString()}
${player.toString()}
player(${payload})
</script></body></html>`
}

function prepare(id) {
  const data=readShift(id)
  checkShift(data)
  const scene=getScene(read('index.html'))
  const report=renderReport(data)
  console.error('Audit passed. Running offline checks and one fresh preset stop and resume.')
  execFileSync(process.execPath,['--test','tools/audit.test.mjs','tools/restart.test.mjs'],{
    env:systemEnv(),windowsHide:true,stdio:['ignore',2,2]
  })
  const restart=freshRestart()
  const html=moviePage(summarize(data,restart),scene)
  const out=mkdtempSync(join('runs','private-demo-'))
  const save=(file,content)=>writeFileSync(join(out,file),content,{flag:'wx'})
  save('night-log.json',JSON.stringify(data,null,2)+'\n')
  save('morning.html',report)
  save('demo.html',html)
  console.error('Audit, tests and preset restart passed. Private demo ready.')
  console.log(resolve(out,'demo.html'))
}

// Importing captions must never start a recovery test.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) prepare(process.argv[2])
