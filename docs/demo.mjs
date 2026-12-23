// Refresh saved evidence with export-draft.mjs.
// Run from the project root with node docs/demo.mjs SHIFT_ID --fresh-restart
import { readFileSync, writeFileSync, readdirSync, mkdtempSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { systemEnv } from '../src/child-env.mjs'
import { timestamp } from '../src/schedule.mjs'
import { audit } from '../tools/audit.mjs'
import { renderReport, matchedFailures } from '../tools/report.mjs'

const read = file => readFileSync(file,'utf8')
function check(ok,message) {
  if (!ok) throw Error(message)
}

export function readShift(id) {
  check(/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(id ?? ''),'Supply the finished shift ID')
  const get = name => read(join('runs',id,'handover',name))
  const state = JSON.parse(get('state.json'))
  check(state.identity.key===id && !state.interrupted,'Expected the uninterrupted shift')
  return audit({state,ledger:get('shift.jsonl'),morning:JSON.parse(get('morning.json'))})
}

export function checkShift(data) {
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

export function getScene(html) {
  const start = html.indexOf('function makeScene(canvas)')
  const end = html.indexOf('function mount()',start)
  check(start>=0 && end>start,'Cannot locate Momo in index.html')
  const scene = html.slice(start,end)
  check(!scene.toLowerCase().includes('</script'),'Unexpected scene markup')
  return scene
}

export function summarize(data,restart) {
  const row = data.rows[0]
  const failed = row.events.slice(0,10).find(e=>!e.pass)
  const fixed = row.events.slice(15).find(e=>e.seed===failed.seed && e.pass)
  check(fixed && failed.order.join()===fixed.order.join(),'Missing matched order')
  const utc = s=>s.slice(11,19)
  return {control:row.replay.good,matched:matchedFailures(data.rows),six:data.firstSixHours.verified,
    orders:data.orders,checks:data.checks,verified:data.verified,revision:data.revision.slice(0,7),seed:failed.seed,order:failed.order.join('  /  '),before:utc(failed.ended),after:utc(fixed.ended),
    start:utc(data.timing.start),end:utc(data.timing.end),minutes:Math.floor(data.timing.longest.ms/60000),
    failures:data.rows.map(row=>row.failures),restart}
}

// Captions describe recorded events. Only a separately supplied clip can show a real Tirion session.
export function scenes(d) {
  const [five,six,last] = d.restart
  return [
    [8,'THE ₹20 MYSTERY','idle','Why does ₹100 become ₹80?',
      'One price test. Two results. It passes every time you run it alone.',
      'Momo hunts the test that left a discount behind.',
      'Flakehunter     /     TypeScript + Vitest     /     recorded orders'],
    [8,'THE FAILURE','scan','The coupon survived.',
      'A coupon test takes 20% off. The price test inherits the same cart.',
      'Seed '+d.seed+'     •     expected ₹100     /     received ₹80     /     failed',
      d.order],
    [7,'THE CONTROL','track','Change the order. Change the price.',
      'Seed '+d.control+'     •     price before coupon     /     ₹100     /     passed',
      'Price also passes alone. The shared cart connects the two tests.',
      'Batch 01     /     same code, different order'],
    [9,'OMEGA     /     AGENT HANDOFF','charge','Scout finds it. Smith checks it.',
      'Scout replays each order twice and sends the results to Smith.',
      'Smith recommends a fresh cart for every test.',
      'Reconstructed from verified decisions     /     Omega + local Qwen'],
    [8,'SCOUT     /     REGRESSION TEST','scan','When should Scout refuse to guess?',
      'A Tirion example exposed two changing failures in one fixed order.',
      'Scout cannot blame test order. It returns no suspect.',
      'Regression case     /     expect(selectReplay(rows)).toBe(null)'],
    [9,'THE REPAIR     /     SCRATCH COPY','strike','One fixture change. No skipped tests.',
      '−   export const fixture = leaking',
      '+   export const fixture = isolated',
      'Earlier Tirion choice reused     /     zero new Tirion requests'],
    [9,'MATCHED REPLAY','verify','Same seed. Same order. ₹100.',
      'Seed '+d.seed+'     /     '+d.before+' UTC   ₹80 failed     →     '+d.after+' UTC   ₹100 passed',
      'All eight checks stayed in place. The regression suite passed.',
      'Batch 01     /     30 orders × 8 checks'],
    [10,'OMEGA     /     SEPARATE RESTART TEST','blocked','Pull the plug after order 5.',
      five+' UTC     /     The fifth result is on disk. The test kills its worker.',
      'Saved so far · 10 scans, 5 replays and 5 candidate orders.',
      'Reconstruction from a separate preset test     /     no model'],
    [10,'OMEGA     /     CHECKPOINT RESTORED','verify','Resume at 6. Keep the first 5.',
      six+' UTC     /     Order 6 passes. All 20 earlier records match.',
      last+' UTC     /     Order 30 passes. All 240 checks are green.',
      'Same journal and patch     /     orders 6–30 each ran once'],
    [11,'OVERNIGHT     /     DEC 22–23 IST','chart','Six hours without intervention.',
      d.six+' batches in six hours. No gap exceeded the 17-minute limit.',
      d.start+' to '+d.end+' UTC     /     '+d.minutes+' full minutes within the limit',
      'Autonomy reported by the operator     /     separate restart excluded'],
    [11,'MORNING REPORT     /     PAIRED ORDERS','scores','The discount is gone.',
      'All '+d.matched+' failing seeds passed on replay with a fresh cart.',
      d.verified+' batches verified. None deferred. Every assertion stayed in place.',
      'Audited Windows run     /     local scratch copies'],
    [11,'HANDOVER     /     HUMAN REVIEW','clear','Momo leaves the merge to you.',
      'SonarQube passed on main at '+d.revision+', the revision used overnight.',
      'The proposed change still needs its own quality check.',
      'Review the diff     /     no automatic merge'],
    [9,'MORNING ON THE BRIDGE','rest','Flakehunter',
      'Sleep through the investigation.',
      'Wake up to the evidence.',
      'Momo     /     the ₹20 mystery']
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
  const rose='#ff92a8'
  function print(value,x,y,font,color,width=1160) {
    ctx.fillStyle=color
    ctx.font=font
    const size=Number(font.match(/(\d+)px/)[1])
    const fit=Math.min(1,width/Math.max(1,ctx.measureText(value).width))
    if (fit<1) ctx.font=font.replace(size+'px',Math.floor(size*fit)+'px')
    ctx.fillText(value,x,y)
  }
  function chart(progress) {
    const w=39
    print('FAILED ORDERS OUT OF TEN',92,104,'bold 20px monospace',rose)
    print('BATCHES 01–'+data.six+'    /    FIRST SIX HOURS',730,104,'bold 20px monospace',mint,465)
    for(const n of [10,5,0]) print(String(n),42,385-24*n,'20px monospace',muted,36)
    data.failures.forEach((n,i)=>{
      const x=94+i*w
      for (let k=0;k<10;k++) block(x,355-24*k,27,20,k<n&&i<progress*28?rose:'#50547d')
      if (i===0 || (i+1)%4===0) print(String(i+1).padStart(2,'0'),x,406,'18px monospace',muted)
    })
    block(94,419,data.six*w-12,5,mint)
    block(94+data.six*w,419,(28-data.six)*w-12,5,'#7874ab')
  }
  function results(progress) {
    const runs=data.verified*10
    const failed=data.failures.reduce((a,b)=>a+b,0)
    const measures=[['BASELINE FAILURES',failed,runs,rose],['CANDIDATE PASSES',data.orders,data.orders,mint]]
    measures.forEach(([label,n,total,color],i)=>{
      const y=152+i*132
      print(label,74,y,'bold 24px monospace',color)
      print(n+' / '+total,978,y,'bold 30px monospace',pale,218)
      block(74,y+25,1132,34,'#39395c')
      block(74,y+25,1132*n/total*progress,34,color)
    })
    print(data.checks.toLocaleString('en-US')+' CANDIDATE CHECKS PASSED',74,400,'bold 23px monospace',gold)
    print('SCALE     0 – 100%',935,400,'20px monospace',muted)
  }
  let planning=false
  let active=-1
  function draw(i,fraction,video,age=0) {
    block(0,0,1280,720,'#0c1028')
    if (video) {
      const sw=video.videoWidth, sh=Math.floor(video.videoHeight*(planning?0.90:1))
      const scale=Math.min(1220/sw,596/sh)
      const w=sw*scale,h=sh*scale
      ctx.imageSmoothingEnabled=true
      ctx.drawImage(video,0,0,sw,sh,(1280-w)/2,64+(596-h)/2,w,h)
      const title=planning?'TIRION     /     MORNING REPORT PLANNING':'TIRION     /     DEVELOPMENT RECORDING'
      print(title,50,42,'bold 20px monospace',mint)
      if (planning) print('Design discussion only     /     Which batch should we review first?',50,681,'bold 23px monospace',gold)
    } else {
      const [,section,mode,title,a,b,caption]=cards[i]
      const progress=Math.min(1,age/2)
      if(i!==active) {
        if(mode!=='chart' && mode!=='scores') pose(mode)
        active=i
      }
      if(mode==='chart') chart(progress)
      else if(mode==='scores') results(progress)
      else {
        ctx.imageSmoothingEnabled=false
        const width=380-10*Math.min(1,age/8)
        const height=width*387/1280
        ctx.drawImage(art,(400-width)/2,129-height,width,height,0,62,1280,387)
      }
      print(section,54,40,'bold 21px monospace',mint,840)
      print('FLAKEHUNTER   /   '+String(i+1).padStart(2,'0'),975,40,'bold 20px monospace',muted,247)
      const lift=i?Math.max(0,1-age*3):0
      ctx.globalAlpha=1-lift*.55
      print(title,54,512+lift*10,'bold 47px "Segoe UI",sans-serif',gold)
      print(a,55,565+lift*6,'29px "Segoe UI",sans-serif',mode==='strike'?rose:pale)
      print(b,55,608+lift*6,'29px "Segoe UI",sans-serif',mode==='strike'?mint:pale)
      print(caption,55,669,'22px "Segoe UI",sans-serif',muted)
      ctx.globalAlpha=1
    }
    block(0,712,1280,8,'#35325c')
    block(0,712,1280*fraction,8,mint)
  }
  draw(0,0)
  const clip=get('clip'), message=get('status'), save=get('save'), start=get('start')
  const size=get('resolution')
  let length=0
  get('media').onchange=()=>{
    length=0
    planning=false
    clip.pause()
    clip.onloadedmetadata=null
    clip.onerror=null
    if (clip.src) URL.revokeObjectURL(clip.src)
    const file=get('media').files[0]
    clip.removeAttribute('src')
    clip.hidden=!file
    start.disabled=Boolean(file)
    if (!file) { message.textContent='Ready to render without a development clip.'; return }
    clip.onloadedmetadata=()=>{
      if (!(Number.isFinite(clip.duration) && clip.duration>0 && clip.videoWidth && clip.videoHeight)) {
        message.textContent='Choose a playable local clip with a known duration.'
        return
      }
      planning=clip.duration>40
      length=planning?8:clip.duration
      start.disabled=false
      message.textContent=planning
        ?'Planning excerpt selected. Only the first 8 seconds and top 90% appear. Check those frames for private details. Audio is omitted.'
        :'Check the clip for credentials and personal information. Audio is omitted.'
    }
    clip.onerror=()=>{start.disabled=true;message.textContent='Cannot play this clip. Choose a different video.'}
    clip.src=URL.createObjectURL(file)
  }
  start.onclick=()=>{
    if (!canvas.captureStream || !window.MediaRecorder) {
      message.textContent='Canvas recording unavailable. Open this local page in current Chrome or Edge.'
      return
    }
    const type=['video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
    if (!type) { message.textContent='WebM recording unavailable in this browser.'; return }
    if(length && clip.readyState<2){message.textContent='Wait for the clip to load.';return}
    const scale=size.value==='1080'?1.5:1
    canvas.width=1280*scale
    canvas.height=720*scale
    ctx.setTransform(scale,0,0,scale,0,0)
    active=-1
    draw(0,0)
    const stream=canvas.captureStream(24)
    const parts=[]
    let recorder
    try { recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:scale>1?8000000:4600000}) }
    catch { stream.getTracks().forEach(t=>t.stop()); message.textContent='Cannot start the WebM encoder.'; return }
    const total=still+length, insert=cards.slice(0,5).reduce((s,c)=>s+c[0],0)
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
      start.disabled=size.disabled=get('media').disabled=false
      clip.controls=true
      clip.hidden=!length
      if (failed || !parts.length) { message.textContent=failed||'No frames recorded.'; return }
      if (save.href) URL.revokeObjectURL(save.href)
      save.href=URL.createObjectURL(new Blob(parts,{type:'video/webm'}))
      save.download='Flakehunter-The-20-Rupee-Mystery-'+Date.now()+'.webm'
      save.hidden=false
      const preview=get('preview')
      preview.hidden=false
      preview.src=save.href
      message.textContent=length?'Video ready. Check the clip and closing frame.':'Video ready. No Tirion recording included.'
    }
    const begin=performance.now()
    function tick() {
      const t=(performance.now()-begin)/1000
      if (t>=total+2) { stop('Recording fell behind. Keep this tab in front and retry.'); return }
      if (t>=total) { stop(active!==cards.length-1?'Closing frame missing. Try 720p.':false); return }
      if (length && t>=insert && t<insert+length) {
        if (!playing) {
          playing=true
          clip.play().catch(()=>stop('Clip playback failed. Check the local file.'))
        }
        if (clip.readyState>=2 && !clip.seeking && clip.currentTime<length) draw(4,t/total,clip)
      } else {
        if (t>=insert+length && length && (!playing || clip.currentTime<length-0.75)) {stop('Clip stalled. Preview it fully and try again.');return}
        if (playing && !clip.paused) clip.pause()
        let seconds=t-(t>=insert+length?length:0),i=0
        while (i<cards.length-1 && seconds>=cards[i][0]) seconds-=cards[i++][0]
        draw(i,t/total,null,seconds)
      }
      message.textContent='Recording locally   •   '+Math.ceil(total-t)+' seconds left. Keep this tab visible.'
      frame=requestAnimationFrame(tick)
    }
    try {recorder.start(1000)}
    catch {stream.getTracks().forEach(t=>t.stop());message.textContent='Recording failed to start.';return}
    clip.pause()
    if (length) {
      clip.currentTime=0
      clip.playbackRate=1
      clip.hidden=true
    }
    get('preview').pause()
    get('preview').hidden=true
    start.disabled=size.disabled=get('media').disabled=true
    clip.controls=false
    save.hidden=true
    document.addEventListener('visibilitychange',hidden)
    active=-1
    tick()
  }
}

export function moviePage(summary,scene) {
  const payload=JSON.stringify(summary).replaceAll('<','\\u003c')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; base-uri 'none'; form-action 'none'">
<title>Flakehunter — Video studio</title>
<style>
body{margin:24px auto;padding:0 20px;max-width:960px;background:#0a0a1d;color:#efedff;font:16px/1.5 system-ui}
header,section{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}
h1{font-size:22px;color:#ffda84}a{color:#8dffda}canvas#screen{width:100%;border-radius:12px;border:1px solid #43406c}
button{border:0;border-radius:8px;background:#8dffda;color:#161030;padding:12px;font-weight:bold;cursor:pointer}
button:disabled{opacity:.5}video{width:min(480px,100%)}#preview{width:100%}[hidden]{display:none!important}select,input{max-width:100%;font:inherit}label{min-width:0}#save{font-weight:700}button:focus-visible,a:focus-visible{outline:3px solid #ffcf81}#status{color:#ffda84}
</style></head><body>
<header><h1>Flakehunter · Video studio</h1><a href="morning.html">Morning report</a><a href="night-log.json">View execution log</a></header>
<canvas id="art" width="400" height="144" hidden></canvas>
<canvas id="screen" width="1280" height="720" aria-label="Flakehunter demo"></canvas>
<p>Two minutes · silent WebM. Momo illustrates the recorded hunt and a separate restart. Only the film frame above is captured. Add genuine Tirion footage at 0:40 if available. For planning recordings over 40 seconds the studio uses the first 8 seconds, crops off the bottom 10% and labels the discussion. Check the visible area for personal details and credentials before sharing.</p>
<section><label>Tirion clip · ≤40s in full, longer clips use an 8s planning intro<br><input type="file" id="media" accept="video/*"></label>
<label>Resolution <select id="resolution"><option value="720">720p</option><option value="1080">1080p</option></select></label>
<button id="start">Render WebM</button><a id="save" hidden>Save video</a></section>
<p id="status" role="status">Ready to render. Keep this tab visible until the video is ready.</p>
<video id="preview" controls muted playsinline hidden aria-label="Rendered video"></video>
<video id="clip" muted playsinline controls hidden></video>
<script>
${scene}
${scenes.toString()}
${player.toString()}
player(${payload})
</script></body></html>`
}

function prepare(id) {
  check(process.argv[3]==='--fresh-restart','Use node docs/export-draft.mjs for a saved run. A new preset restart requires --fresh-restart.')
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
  console.error('Audit, tests and preset restart passed. Video studio ready.')
  console.log(resolve(out,'demo.html'))
}

// Importing captions must never start a recovery test.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) prepare(process.argv[2])
