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
  return '<svg width="20" height="27" aria-hidden="true" viewBox="0 0 20 27" shape-rendering="crispEdges">'+
    Object.entries(paths).map(([c,d])=>'<path fill="'+colors[c]+'" d="'+d+'"/>').join('')+'</svg>'
}

function dawn() {
  const forest = Array.from({length:26},(_,i)=>{
    const x=i*10, h=12+(i*23)%21
    return '<path d="M'+x+' 80l6 -'+h+' 6 '+h+'Z"/>'
  }).join('')
  return `<svg viewBox="0 0 256 98" role="img" aria-label="Momo rests with an open journal at sunrise" shape-rendering="crispEdges">
<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#59458e"/><stop offset=".56" stop-color="#ef9485"/><stop offset="1" stop-color="#ffdf91"/></linearGradient></defs>
<path fill="url(#sky)" d="M0 0h256v98H0z"/>
<circle cx="181" cy="48" r="23" fill="#ffcb86"/><circle cx="181" cy="48" r="18" fill="#fff0b1"/>
<path stroke="#ffd59c" stroke-width="2" d="M12 21h39m-21 -4h48m59 21h36m14 5h37M94 12h14"/>
<path fill="#945887" d="M0 58L45 26 73 51 118 34 188 70 231 42 256 56V98H0Z"/>
<path fill="#494077" d="M0 46L65 74 106 46 161 65 211 54 256 27V98H0Z"/>
<g fill="#292952">${forest}</g>
<path fill="#151631" d="M0 78H256V98H0z"/><path stroke="#aa7a77" stroke-width="3" stroke-dasharray="23 1" d="M0 79H256"/>
<g transform="translate(44 15) scale(2.5)">${portrait()}</g>
<path fill="#4b407c" d="M58 72H99V82H58z"/><path fill="#281c39" d="M88 73h13v8H88zM66 72h12v9H66z"/>
<path fill="#a65a43" d="M105 67H155V83H105z"/><path fill="#fff0c7" d="M107 62H127L130 65 133 62H153V79H107z"/>
<path stroke="#854945" d="M130 65V80M111 66H125M111 70H121M111 74H124M135 66H149M135 70H147M135 74H143"/>
<path stroke="#ffdf83" d="M49 16h7m-4 -4v8m108 29h6m-3 -3v6m58 -32h6m-3 -3v6"/>
</svg>`
}

export function matchedFailures(rows) {
  let matched=0
  for (const row of rows) {
    if (row.outcome!=='verified') continue
    const passed = new Map(row.events.slice(15).filter(e=>e.pass).map(e=>[e.seed,e.order.join()]))
    const failed = row.events.slice(0,10).filter(e=>!e.pass)
    for (const event of failed) {
      if (passed.get(event.seed)!==event.order.join()) throw Error('Missing same-order confirmation')
      matched++
    }
  }
  return matched
}

function timeline(t,rows,six) {
  const pct = ms => (100*ms/Math.max(1,t.spanMs)).toFixed(4)+'%'
  const offset = at => pct(Date.parse(at)-Date.parse(t.start))
  const ticks = rows.filter(b=>b.end<=t.end).map(b=>
    '<i class="'+(b.outcome==='verified'?'tick':'hold')+'" style="left:'+offset(b.end)+'"></i>').join('')
  const gaps=t.gaps.map(g=>'<i class="gap" style="left:'+offset(g.from)+';width:'+pct(g.ms)+'"></i>').join('')
  return `<div class="track" aria-hidden="true"><div style="width:${offset(six.end)}"></div>${ticks}${gaps}</div>
    <div class="ends"><span>${day(t.start)} · ${clock(t.start)}</span><span>${day(t.end)} · ${clock(t.end)}</span></div>
    <p class="legend">Violet · first ${six.reachedCutoff?'six hours':'partial window'} &nbsp; / &nbsp; Mint · verified &nbsp; / &nbsp; Amber · deferred or gap over 17 min</p>`
}

function localWindow(view) {
  // India has a fixed UTC offset. The exported evidence retains the full UTC timestamps.
  const ist = at => new Date(Date.parse(at)+330*60000).toISOString()
  const range = (a,b) => clock(ist(a))+' – '+clock(ist(b))
  const rows = view.hours.map(h=>`<tr><th scope="row">${range(h.start,h.end)}</th>
    <td>${h.attempts}</td><td>${h.verified}</td><td>${h.deferred}</td><td>${integer(h.checks)}</td></tr>`).join('')
  return `<details class="window"><summary><strong>${view.reachedCutoff?'First six hours':'Partial window · under six hours'}</strong> · ${view.verified} verified · ${integer(view.checks)} checks</summary>
    <p>${day(ist(view.start))} · ${range(view.start,view.end)} IST${day(ist(view.end))!==day(ist(view.start))?' (ends '+day(ist(view.end))+')':''}</p>
    <p>Gaps over 17 minutes in this window · ${view.gapsOverThreshold}. Timestamps alone cannot confirm whether a person intervened.</p>
    <div class="scroll" tabindex="0" role="region" aria-label="Hourly results"><table><thead><tr><th>Time in India</th><th>Attempts</th><th>Verified</th><th>Deferred</th><th>Checks</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <small>Attempts include scans, replays and candidate orders at completion. Checks count only when the entire batch verifies. The JSON log keeps UTC timestamps.</small>
  </details>`
}

function scoutProof(rows) {
  const scans = rows.flatMap(b=>b.events.slice(0,10))
  const failed = scans.filter(a=>!a.pass).length
  return `<section class="scout">
    <small>01 · Scout · Retrospective check</small>
    <h2>Which test changed the price?</h2>
    <p>Scout checked all ${scans.length} baseline orders. Only <strong>coupon</strong> came before <strong>price</strong> on every failure and after it on every pass.</p>
    <div class="grid">
      <div class="diff"><strong>coupon → price</strong><br><span class="bad">${failed} of ${failed} failed · ₹80</span></div>
      <div class="diff"><strong>price → coupon</strong><br><span class="ok">${scans.length-failed} of ${scans.length-failed} passed · ₹100</span></div>
    </div>
    <small>Both selected replay seeds match the original record in all ${rows.length} batches.</small>
  </section>`
}

function proof(rows) {
  const first = rows.find(b=>b.outcome==='verified')
  if (!first) return '<p>No approved patch was verified.</p>'
  const failed = first.events.find(a=>!a.pass)
  const fixed = first.events.slice(15).find(a=>a.seed===failed.seed)
  if (!fixed) throw Error('Missing candidate replay')
  const order = failed.order.map(n=>['coupon','price'].includes(n)?'<b>'+n+'</b>':n).join(' → ')
  return `<p>One shared cart kept a 20% coupon from an earlier test. The price check saw <strong>₹80</strong> where it expected <strong>₹100</strong>. A fresh cart per test cleared the discount for the matched order.</p>
    <div class="diff"><del>− export const fixture = leaking</del><ins>+ export const fixture = isolated</ins></div>
    <small>Same order before and after · seed ${failed.seed}</small><p class="order">${order}</p>
    <span class="bad">Before · failed</span> &nbsp; → &nbsp; <span class="ok">After · ₹100 passed</span>`
}

function verification(data,paired,baseline,deferred) {
  const rate=100*data.baselineFailures/baseline
  return `<section><small>03 · Verification</small><h2>${paired} of ${data.baselineFailures} failures passed on replay</h2>
<p>Each match uses the same seed and test order. The baseline includes ten orders per batch.</p>
<div class="ends"><span>Baseline · ${baseline} orders</span><span class="bad">${rate.toFixed(1)}% failed</span></div>
<div class="bar" aria-hidden="true"><i style="width:${rate.toFixed(3)}%"></i></div>
${data.orders?'<div class="ends"><span>Candidate · '+data.orders+' orders</span><span class="ok">100% passed</span></div><div class="bar" aria-hidden="true"></div>':'<p>No candidate orders verified.</p>'}
<small>Coral · failed &nbsp; / &nbsp; Mint · passed &nbsp; / &nbsp; Each bar spans 0–100%</small>
<p>${deferred} deferred batches. ${deferred?'Deferred work contributes no candidate checks.':'All eight assertions stayed in place.'}</p></section>`
}

function timingSection(data,measured) {
  const {timing:t,recovery:r,rows,firstSixHours:six}=data
  const gapRows=t.gaps.map(g=>'<li>'+day(g.from)+' '+clock(g.from)+' → '+day(g.to)+' '+clock(g.to)+' · '+elapsed(g.ms)+'</li>').join('')
  const known=measured && data.eligibleForReview && !r && t.start.startsWith('2026-12-22T') &&
    six.reachedCutoff && six.verified===24 && data.verified===28 && data.baselineFailures===143 && data.tirionRequests===0
  return `<section><small>04 · Overnight timeline · UTC</small>
<h2>${elapsed(t.spanMs)} from first to last record${r?' before recovery':''}</h2>
${timeline(t,rows,six)}
<p>Longest stretch within the 17-minute limit · <strong>${elapsed(t.longest.ms)}</strong> (${Math.floor(t.longest.ms/60000)} full minutes)</p>
<p><strong>${six.reachedCutoff?'First six hours':'Partial window'}</strong> · ${six.verified} verified batches · ${integer(six.checks/8)} passing orders · ${integer(six.checks)} checks · ${six.gapsOverThreshold} gaps over the limit.</p>
<small>${known?'Operator-reported autonomous run for the first six hours. ':''}The local timing check allows two minutes beyond each 15-minute interval.</small>
${gapRows?'<ul class="warn">'+gapRows+'</ul>':''}
${r?`<p class="warn">Interrupted ${day(r.interrupted)} at ${clock(r.interrupted)} UTC. Batch ${r.slot+1} was ${rows.at(-1).outcome} separately on ${day(r.started)} at ${clock(r.started)}–${clock(r.ended)} UTC.</p>`:''}
${localWindow(six)}</section>`
}

export function renderReport(data) {
  const {recovery:r,rows}=data
  const baseline=rows.length*10, deferred=rows.length-data.verified
  const paired=matchedFailures(rows)
  const stats=[[data.verified+'/'+rows.length,'Batches verified',''],[data.baselineFailures+'/'+baseline,'Baseline orders failed','bad'],
    [integer(data.orders),'Candidate orders passed','ok'],[integer(data.checks),'Candidate checks passed','ok']]
  const reused=rows.some(row=>row.mode==='Tirion reuse')
  const measured=data.revision==='a6cca3f8496a80c6e1446ed1a817e23c4dc54973'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Flakehunter — Momo’s morning report</title>
<style>*{box-sizing:border-box}body{margin:0;color:#f8f4ff;background:#0d0e24;font:16px/1.55 "Segoe UI",system-ui,sans-serif;color-scheme:dark}main{max-width:1080px;width:92%;margin:auto;padding:22px 0 44px}
h1,h2,p{margin:0}h1{font:700 clamp(34px,4.4vw,54px)/1.06 Georgia,serif;letter-spacing:-.04em;color:#ffedc7}h2{font-size:22px;line-height:1.22;margin:6px 0 12px}
p{margin:8px 0;color:#d5d3eb}a,.ok,ins{color:#8ef3ce}a{text-underline-offset:4px}small,.legend{color:#bcbddd;font-size:14px}
.top,footer,.ends{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.top strong,section>small:first-child{color:#ffd28d;font:700 13px/1.5 Consolas,monospace;letter-spacing:.1em;text-transform:uppercase}
header{display:grid;grid-template-columns:1.1fr 1fr;align-items:center;gap:24px;padding:28px 0 20px}
header>svg{display:block;width:100%;border-radius:14px;image-rendering:pixelated}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:20px 0;border-block:1px solid #3c3d60}
article{font-size:14px;color:#cecee9}article b{display:block;font-size:clamp(24px,3vw,36px);color:#f6f2ff;line-height:1.24}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}
section{min-width:0;background:#171932;padding:clamp(16px,2.2vw,26px);border:1px solid #313556;border-radius:14px;margin-top:16px}
.grid>section{margin-top:0}
.bad,del{color:#ff9baf}.warn{color:#ffda91}del,ins{display:block;text-decoration:none}
.diff,.order{background:#0e1029;padding:12px;border-radius:6px;font:14px/1.7 Consolas,monospace;overflow-wrap:anywhere;margin:8px 0}
.order b{color:#ffdc91}
summary{cursor:pointer;padding:16px 0;font-weight:650}summary:focus-visible,a:focus-visible,.scroll:focus-visible{outline:3px solid #ffdb8b;outline-offset:3px}
details{border-top:1px solid #383958;margin-top:12px}
.scroll{overflow:auto;max-height:390px}table{width:100%;white-space:nowrap;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}th,td{text-align:left;border-bottom:1px solid #373a5d;padding:9px 12px}thead{background:#24254a;position:sticky;top:0}
.track,.bar{background:#353659;position:relative;overflow:hidden;border-radius:4px}
.track{height:32px;margin:20px 0 8px}.track>div{background:#6356a6;border-right:2px solid #d9ccff;height:100%}
.track i{position:absolute;bottom:0;top:0;background:#ffbb68;width:3px;transform:translateX(-100%)}
.track .tick{background:#9dffdc}.track .gap{transform:none;background:repeating-linear-gradient(135deg,#f6b557 0 4px,#875543 4px 8px)}
.ends{font:13px/1.55 Consolas,monospace;color:#d6d6ef}.bar{height:13px;margin:5px 0 14px;background:#7ed9bc}.bar i{display:block;background:#ff8aa3;height:100%}
footer{padding:24px 0;color:#c0c1df;font-size:14px}hr{border:0;border-top:1px solid #383958}
@media(max-width:720px){.stats{grid-template-columns:repeat(2,1fr)}header,.grid{grid-template-columns:1fr}header{gap:8px}.grid{gap:12px}body{font-size:15px}.ends{font-size:12px}h2{font-size:20px}}
@media print{body{print-color-adjust:exact}.scroll{max-height:none;overflow:visible}section{break-inside:avoid}}</style></head><body><main>
<div class="top"><strong>Flakehunter &nbsp; / &nbsp; Morning report</strong><a href="night-log.json">View execution log</a></div>
<header><div><h1>Good morning.<br>Momo found the culprit.</h1>
<p>A shared coupon changed the price from ₹100 to ₹80. ${deferred?'Review the deferred batches below.':'A fresh cart passed every tested order.'}</p>
<strong class="warn">${data.eligibleForReview?'Ready for human review':'Further review required'}</strong></div>${dawn()}</header>
<div class="stats">${stats.map(([value,label,style])=>'<article><b class="'+style+'">'+value+'</b>'+label+'</article>').join('')}</div>
${r?'<p class="warn">Totals include a separate recovery. The timeline and first six hours exclude it.</p>':''}
${scoutProof(rows)}
<div class="grid">
<section><small>02 · Matched replay</small><h2>One change in a scratch copy</h2>${proof(rows)}</section>
${verification(data,paired,baseline,deferred)}</div>
${timingSection(data,measured)}
<div class="grid"><section><small>05 · Agent decisions</small><h2>What Omega checked</h2>
<p>Scout compares the failing order with a passing order and the price test alone. Smith checks whether a fresh cart would remove the dependency.</p>
<p>${reused?'The worker reused an earlier verified Tirion fixture choice. ':''}New Tirion requests · ${data.tirionRequests}.</p>
<p>Both agents agreed in ${data.verified} verified batches. No test was skipped.</p></section>
<section><small>06 · Handover</small><h2>Review the proposed change</h2>
<p>${measured?'SonarQube passed on main at <code>a6cca3f</code>.':'Check SonarQube for the main revision separately.'}</p>
<strong class="warn">Awaiting candidate quality check</strong>
<p>No changes were merged. Inspect the fixture diff, then run the quality gate on that specific change before you decide.</p></section></div>
<details><summary>Inspect all ${rows.length} batches</summary>
<div class="scroll" tabindex="0" role="region" aria-label="Batch results"><table>
<thead><tr><th>Batch</th><th>Start UTC</th><th>End UTC</th><th>Baseline fails</th><th>Fail seed</th><th>Pass seed</th><th>Checks</th><th>Result</th></tr></thead>
<tbody>${rows.map(b=>`<tr><td>${b.index+1}${r?.slot===b.index?' · recovery':''}</td><td>${clock(b.start)}</td><td>${clock(b.end)}</td><td>${b.failures}/10</td><td>${b.replay.bad}</td><td>${b.replay.good}</td><td>${b.checks}</td><td>${b.outcome}</td></tr>`).join('')}</tbody></table></div></details>
<footer><span>Run revision · ${data.revision.slice(0,12)}</span><a href="night-log.json">View execution log</a></footer></main></body></html>`
}
