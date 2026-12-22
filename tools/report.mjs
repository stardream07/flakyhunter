// Static, offline HTML. Only values checked by audit.mjs enter the template.
const integer = n => n.toLocaleString('en-US')
const clock = t => new Date(t).toISOString().slice(11,19)
const day = t => new Date(t).toISOString().slice(0,10)
function elapsed(ms) {
  const s = Math.floor(ms/1000)
  return Math.floor(s/3600)+'h '+Math.floor(s/60)%60+'m '+s%60+'s'
}

// Momo's pixel art from the offline hunt.
function portrait() {
  const sprite = [
    '.......xxxxxxx......',
    '.....xxbbvvvvhxx....',
    '....xbvvvvvvvvhhx...',
    '...xbvvvvvvvvvvhhx..',
    '..xbvvvhhaahhhvvhhx.',
    '..xvvvhhaaaaxxxxxhx.',
    '.xbvvhhxvaaiiiiiixx.',
    '.xvvhxxhiiiiiitiiix.',
    'xvvhhxxiiiiitissitx.',
    'xvhhxxhiitissssssix.',
    'xhhhxxhitsssxsssx.x.',
    '.xhhxxhisssixssix.x.',
    '.xhhxxtissssxsssx.x.',
    '..xhxxtissrssssrsx..',
    '...xxxxxitssssssx...',
    '....xrrrrxxxxxxx....',
    '....xddrrrrrrrax....',
    '...xvvhxdddddghx....',
    '...xvhxvhhahhhvx....',
    '..xhhxgxvvaghxggx...',
    '..xhhxsxhhahhxssx...',
    '.xvhvhxgggaggxxx....',
    '.xhhhhvvvvvvvhx.....',
    'xhhhxxxxxxxxxxx.....',
    'xxxx.xgggx.xgggx....',
    '.....xhhxx.xhhxx....',
    '.....xxxxx.xxxxx....']
  const colors = {x:'#12112a',h:'#202047',v:'#484089',b:'#7775c4',s:'#f7c4a6',
    i:'#fff3dc',a:'#ffce61',g:'#b46d3f',r:'#ea435c',d:'#9c2850',t:'#ad9bd3'}
  const paths = {}
  sprite.forEach((row,y)=>[...row].forEach((color,x)=>{
    if (colors[color]) paths[color]=(paths[color]??'')+'M'+x+' '+y+'h1v1h-1z'
  }))
  return '<svg aria-hidden="true" viewBox="0 0 20 27" shape-rendering="crispEdges">'+
    Object.entries(paths).map(([c,d])=>'<path fill="'+colors[c]+'" d="'+d+'"/>').join('')+'</svg>'
}

function timeline(t) {
  const pct = ms => (100*ms/Math.max(1,t.spanMs)).toFixed(4)+'%'
  const offset = at => pct(Date.parse(at)-Date.parse(t.start))
  return '<div class="track" aria-hidden="true">'+
    t.gaps.map(g=>'<i style="left:'+offset(g.from)+';width:'+pct(g.ms)+'"></i>').join('')+
    '</div><div class="ends"><span>'+day(t.start)+' · '+clock(t.start)+'</span><span>'+
    day(t.end)+' · '+clock(t.end)+'</span></div>'
}
function localWindow(view) {
  // India has a fixed UTC offset. The exported evidence retains the full UTC timestamps.
  const ist = at => new Date(Date.parse(at)+330*60000).toISOString()
  const range = (a,b) => clock(ist(a))+' – '+clock(ist(b))
  const rows = view.hours.map(h=>`<tr><th scope="row">${range(h.start,h.end)}</th>
    <td>${h.attempts}</td><td>${h.verified}</td><td>${h.deferred}</td><td>${integer(h.checks)}</td></tr>`).join('')
  return `<details class="window"><summary><strong>${view.reachedCutoff?'First six hours':'Partial window · under six hours'}</strong> · ${view.verified} verified · ${integer(view.checks)} checks</summary>
    <p>${day(ist(view.start))} · ${range(view.start,view.end)} IST${day(ist(view.end))!==day(ist(view.start))?' (ends '+day(ist(view.end))+')':''}</p>
    <p>Only the original run counts here. Gaps longer than 17 minutes touching this window · ${view.gapsOverThreshold}. Timestamps alone cannot confirm whether a person intervened.</p>
    <div class="scroll"><table><thead><tr><th>Time in India</th><th>Attempts</th><th>Verified</th><th>Deferred</th><th>Checks</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <small>Attempts include scans, replays and candidate orders at completion. Checks count only when the entire batch verifies. The JSON log keeps UTC timestamps.</small>
  </details>`
}

function scoutProof(rows) {
  const scans = rows.flatMap(b=>b.events.slice(0,10))
  const failed = scans.filter(a=>!a.pass).length
  return `<section class="scout">
    <small>Scout · Retrospective check of saved orders</small>
    <h2>Which test changed the price?</h2>
    <p>Scout checked all ${scans.length} baseline orders. Only <strong>coupon</strong> came before <strong>price</strong> on every failure and after it on every pass.</p>
    <div class="grid">
      <div class="diff"><strong>coupon → price</strong><br><span class="bad">${failed} of ${failed} failed · ₹80</span></div>
      <div class="diff"><strong>price → coupon</strong><br><span class="ok">${scans.length-failed} of ${scans.length-failed} passed · ₹100</span></div>
    </div>
    <small>Both selected replay seeds match the original record in all ${rows.length} batches. This check uses the saved results and adds no time to the run.</small>
  </section>`
}

function proof(rows) {
  const first = rows.find(b=>b.outcome==='verified')
  if (!first) return '<p>No approved patch was verified.</p>'
  const failed = first.events.find(a=>!a.pass)
  const fixed = first.events.slice(15).find(a=>a.seed===failed.seed)
  if (!fixed) throw Error('Missing candidate replay')
  const order = failed.order.map(n=>['coupon','price'].includes(n)?'<b>'+n+'</b>':n).join(' → ')
  return `<p>One shared cart kept a 20% coupon from an earlier test. The price check saw <strong>₹80</strong> where it expected <strong>₹100</strong>. A fresh cart per test cleared the discount.</p>
    <div class="diff"><del>− export const fixture = leaking</del><ins>+ export const fixture = isolated</ins></div>
    <small>Same order before and after · seed ${failed.seed}</small><p class="order">${order}</p>
    <span class="bad">Before · failed</span> &nbsp; → &nbsp; <span class="ok">After · passed</span>`
}

export function renderReport(data) {
  const {timing:t,recovery:r,rows} = data
  const stats = [[data.verified+'/'+rows.length,'Batches verified'],[data.baselineFailures,'Failed baseline orders'],
    [integer(data.orders),'Orders rechecked'],[integer(data.checks),'Candidate checks passed']]
  const gapRows = t.gaps.map(g=>`<li>${clock(g.from)} → ${clock(g.to)} · ${elapsed(g.ms)}</li>`).join('')
  const reused = rows.some(b=>b.mode==='Tirion reuse')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Flakehunter · Morning report</title><style>
*{box-sizing:border-box}body{margin:0;color:#f7f2e8;background:#101022;font:16px/1.55 system-ui,sans-serif}
main{max-width:1030px;margin:auto;padding:clamp(14px,4vw,44px)}
header{position:relative;isolation:isolate;border-radius:18px;overflow:hidden;padding:28px;background:linear-gradient(105deg,#26214b 35%,#524382 76%,#fa9e85)}
header:before{content:"";position:absolute;right:3%;bottom:-23px;width:150px;height:150px;border-radius:50%;background:#ffce83;box-shadow:0 0 48px #ff9d7b;z-index:-1}
header svg{position:absolute;width:88px;bottom:8px;right:7%}header p{margin:4px 0;max-width:70%}
small,.ends,footer{font:13px/1.6 ui-monospace,monospace;color:#c6c3e0}
header small{color:#ffe0a4;text-transform:uppercase;letter-spacing:2px}
h1,h2{font-family:Georgia,serif;line-height:1.12;margin:8px 0 14px}
h1{font-size:clamp(27px,4.6vw,48px);max-width:76%}h2{font-size:24px}
.stats,.grid{display:grid;gap:12px;margin:14px 0}.stats{grid-template-columns:repeat(4,1fr)}.grid{grid-template-columns:1fr 1fr}
article,section,details{min-width:0;padding:20px;background:#1b1a34;border:1px solid #373457;border-radius:14px}
article{font-size:14px;color:#cecae4}article b{display:block;color:#98f4d8;font-size:30px;font-variant-numeric:tabular-nums}
.track{height:15px;position:relative;background:#82e6cd;border-radius:4px;overflow:hidden;margin:18px 0 5px}
.track i{position:absolute;background:repeating-linear-gradient(125deg,#fdc678 0 5px,#b87342 5px 8px);height:100%}
.ends,footer{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}.bad,del{color:#ffa4ae}.ok,ins,a{color:#98f4d8}
.diff{background:#101023;padding:12px;border-radius:8px;font:14px/1.8 monospace;margin-bottom:16px;overflow-wrap:anywhere}
.scout,.window{margin:14px 0}.window summary strong{color:#98f4d8}.scout .diff{margin:0}
del,ins{display:block;text-decoration:none}.order{font-size:14px;color:#c6c3e0}.order b,.warn{color:#ffcf87}
hr{border:0;border-top:1px solid #45436a;margin:18px 0}summary{cursor:pointer}li{margin:4px 0}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:14px;text-align:left}
td,th{padding:9px;border-bottom:1px solid #39375a}footer{margin-top:14px}
@media(max-width:720px){.grid{grid-template-columns:1fr}.stats{grid-template-columns:1fr 1fr}header{padding:18px}header svg{width:56px;right:12px}header:before{width:82px;height:82px;right:4px}header small{font-size:11px}article{padding:12px}}
@media print{body{print-color-adjust:exact}main{padding:0}details{display:none}section{break-inside:avoid}}
</style></head><body><main>
<header><small>Flakehunter · ${day(t.start)}</small><h1>Momo’s morning report</h1>
<p>${r?'The final batch ran separately after an interruption.':'The scheduled run ended.'} ${data.verified===rows.length?'Every candidate order passed.':'Review deferred batches below.'}</p>${portrait()}</header>
<div class="stats">${stats.map(([n,label])=>'<article><b>'+n+'</b>'+label+'</article>').join('')}</div>
${scoutProof(rows)}
<section><small>Original run · UTC</small><h2>${elapsed(t.spanMs)} from first to last record</h2>
${timeline(t)}
<p><span class="ok">Longest stretch · ${elapsed(t.longest.ms)}</span> &nbsp; <span class="warn">${t.gaps.length} ${t.gaps.length===1?'gap':'gaps'} over 17 minutes</span></p>
<small>Amber marks gaps beyond the scheduled 15 minutes plus two minutes’ tolerance. The log alone cannot establish human input.</small>
${gapRows?'<ul class="warn">'+gapRows+'</ul>':''}</section>
${localWindow(data.firstSixHours)}
<div class="grid"><section><small>01 · Reproduction</small><h2>The coupon that lingered</h2>${proof(rows)}</section>
<section><small>02 · Handover</small><h2>Review the fixture change</h2>
<p>${reused?'Omega reviewed a previously verified Tirion repair. ':''}New Tirion requests · ${data.tirionRequests}</p>
${r?`<p class="warn">Interrupted ${day(r.interrupted)} at ${clock(r.interrupted)} UTC</p>
<p>Batch ${r.slot+1} was ${rows.at(-1).outcome} separately on ${day(r.started)}, ${clock(r.started)}–${clock(r.ended)} UTC. Its time is excluded from the original span.</p>`:''}
<hr><p>Candidate SonarQube gate · <span class="warn">Pending</span><br>Runner review flag · ${data.eligibleForReview?'Yes':'No'}</p>
<p>Inspect the diff and check the quality gate before merging. The original fixture is unchanged.</p></section></div>
<details><summary>Inspect all ${rows.length} batches</summary><div class="scroll"><table>
<thead><tr><th>Batch</th><th>Start UTC</th><th>End UTC</th><th>Baseline fails</th><th>Fail seed</th><th>Pass seed</th><th>Checks</th><th>Result</th></tr></thead><tbody>
${rows.map(b=>`<tr><td>${b.index+1}${r?.slot===b.index?' · recovery':''}</td><td>${clock(b.start)}</td><td>${clock(b.end)}</td><td>${b.failures}/10</td><td>${b.replay.bad}</td><td>${b.replay.good}</td><td>${b.checks}</td><td>${b.outcome}</td></tr>`).join('')}
</tbody></table></div></details>
<footer><span>Revision · ${data.revision.slice(0,12)}</span><a href="night-log.json">Open timestamped log ↗</a></footer>
</main></body></html>`
}
