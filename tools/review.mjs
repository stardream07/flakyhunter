// Optional local release check. No server, browser extension, model or agent worker.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { systemEnv } from '../src/child-env.mjs'

function browserChecks() {
  const list=document.querySelector('ol')
  const heading=document.querySelector('h2')
  const requireResult=(ok,what)=>{if(!ok)throw Error(what)}
  function layout(doc) {
    requireResult(doc.documentElement.scrollWidth<=doc.documentElement.clientWidth+1,'Horizontal overflow')
    for (const el of doc.querySelectorAll('button,select,summary,nav a')) {
      const rect=el.getBoundingClientRect()
      if(!rect.width)continue
      requireResult(rect.left>=0 && rect.right<=doc.documentElement.clientWidth+1,'Clipped control')
      requireResult(el.tabIndex>=0,'Control missing from tab order')
    }
  }
  function hunt(win,doc) {
    const get=name=>doc.getElementById('fh-'+name)
    const hit=name=>get(name).click()
    const queue=new Map()
    let id=0
    // Only the disposable QA frame uses a virtual clock. Execute the real player handlers.
    win.setTimeout=fn=>{queue.set(++id,fn);return id}
    win.clearTimeout=n=>queue.delete(n)
    function finish() {
      for (let n=0;queue.size && n<100;n++) {
        const [key,fn]=queue.entries().next().value
        queue.delete(key)
        fn()
        layout(doc)
      }
      requireResult(!queue.size,'Hunt never finished')
    }
    hit('start')
    hit('start')
    requireResult(!queue.size && get('start').textContent==='Resume','Pause')
    hit('start')
    finish()
    requireResult(get('log').children.length===45 && get('progress').textContent.includes('240'),'Verification')
    requireResult(get('before').textContent.includes('₹80') && get('after').textContent.includes('₹100'),'Prices')
    get('journal').open=true
    get('diff').open=true
    layout(doc)
    hit('replay')
    finish()
    requireResult(get('log').children.length===45,'Replay')
    get('mode').value='skip'
    hit('start')
    finish()
    requireResult(get('progress').textContent==='Rejected' && get('log').children.length===15,'Skip guard')
  }
  function inspect(frame) {
    const doc=frame.contentDocument
    requireResult(doc?.body,'Page did not load')
    layout(doc)
    if(frame.dataset.view==='index') hunt(frame.contentWindow,doc)
    if(frame.dataset.view==='morning') {
      doc.querySelectorAll('details').forEach(el=>{el.open=true})
      layout(doc)
      requireResult(doc.querySelectorAll('.track .tick').length===28,'Timeline')
      requireResult(doc.querySelector('a[href="night-log.json"]'),'Log link')
      requireResult(doc.body.textContent.includes('6,720'),'Checks')
    }
    if(frame.dataset.view==='studio') {
      requireResult(doc.getElementById('start').onclick,'Player did not initialise')
      requireResult(doc.getElementById('screen').width===1280,'Frame dimensions')
      requireResult(frame.contentWindow.MediaRecorder && doc.getElementById('screen').captureStream,'WebM API unavailable')
    }
  }
  let passed=0
  const frames=document.querySelectorAll('iframe')
  for(const frame of frames) {
    const row=document.createElement('li')
    row.textContent=frame.title+' · '
    try {inspect(frame);row.append('Passed');passed++}
    catch(error){row.append(error.message);row.style.color='#ff9aa7'}
    list.append(row)
    frame.remove()
  }
  heading.textContent=passed+' / '+frames.length+' checks passed'
}

function reviewPage(folder) {
  const screens=[[1920,1080],[1366,768],[390,844],[320,640]]
  const frames=['index','morning','studio'].map(view=>{
    const source=readFileSync(join(folder,view+'.html'),'utf8')
      .replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return screens.map(([w,h])=>`<iframe title="${view} · ${w} × ${h}" data-view="${view}" width="${w}" height="${h}" srcdoc="${source}"></iframe>`).join('')
  }).join('')
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Flakehunter · Layout checks</title><style>
body{background:#0c0e26;color:#ebecff;font:16px/1.6 system-ui;margin:5%}
a{color:#8cf3d1}iframe{position:fixed;left:-3000px;top:0;border:0}
</style><body><h1>Flakehunter · Layout checks</h1>
<a href="index.html">Start the hunt</a> · <a href="morning.html">Morning report</a> · <a href="studio.html">Video studio</a>
<h2>Checking local pages…</h2><ol></ol>
<p>Checks frame width, controls and playback logic. Inspect the film separately after rendering.</p>
${frames}<script>window.addEventListener('load',${browserChecks.toString()})</script></body></html>`
}

const env=systemEnv()
function run(args) {
  execFileSync(process.execPath,args,{env,stdio:'inherit',windowsHide:true})
}
run(['tools/check-scout.mjs'])
run(['--test','tools/audit.test.mjs','tools/scout-source.test.mjs','tools/restart.test.mjs'])
run(['node_modules/vitest/vitest.mjs','run','--dir=tests'])
const app=execFileSync(process.execPath,['docs/export-draft.mjs','--review'],{env,encoding:'utf8'}).trim()
const folder=dirname(app)
run(['node_modules/vite/bin/vite.js','build','--outDir',join(folder,'build')])
const file=join(folder,'checks.html')
writeFileSync(file,reviewPage(folder),{flag:'wx'})
console.log(file)
