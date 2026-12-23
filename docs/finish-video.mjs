// Local Windows shortcut for the reviewed December 23 planning capture.
// No run, worker or model launches. The raw recording stays outside the repo.
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { createReadStream, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { pipeline } from 'node:stream'

const bytes = 117404202
const home = homedir()
const folders = [
  join(home,'Downloads'), join(home,'Videos','Screen Recordings'),
  join(home,'Videos','Captures'), join(home,'Videos'), join(home,'Desktop'),
  join(home,'OneDrive','Videos','Screen Recordings'),
  join(home,'AppData','Local','Packages','Microsoft.ScreenSketch_8wekyb3d8bbwe','TempState','Recordings')
]
function findRecording() {
  const matches = []
  for (const folder of folders) {
    let files
    try { files = readdirSync(folder,{withFileTypes:true}) } catch { continue }
    for (const entry of files) {
      if (!entry.isFile() || !/\.mp4$/i.test(entry.name)) continue
      const path = join(folder,entry.name)
      try {
        const stat=lstatSync(path)
        if (stat.isFile() && stat.size===bytes) matches.push(path)
      } catch { continue }
    }
  }
  return matches.length===1 ? matches[0] : matches.find(p=>p.endsWith('20261223-1408-41.6513184.mp4'))
}

function finish(hasFile,bytes) {
  const get=id=>document.getElementById(id)
  const media=get('media'), clip=get('clip'), start=get('start')
  const status=get('status'), save=get('save'), preview=get('preview')
  start.hidden=true
  clip.preload='auto'
  preview.preload='auto'
  get('resolution').value='720'
  get('resolution').disabled=true
  document.querySelector('header').querySelectorAll('a').forEach(a=>a.remove())
  const manual=()=>{
    media.parentElement.hidden=false
    status.textContent='Choose the second Tirion MP4. Rendering and saving will start automatically.'
    status.scrollIntoView({block:'center'})
  }
  function begin() {
    if (document.hidden) return
    document.removeEventListener('visibilitychange',begin)
    if (clip.videoWidth!==1894 || clip.videoHeight!==968 ||
        Math.abs(clip.duration-119.966633)>0.15 || start.disabled) {
      status.textContent='This video does not match the reviewed capture. Choose the original second MP4.'
      media.parentElement.hidden=false
      return
    }
    media.parentElement.hidden=true
    get('screen').scrollIntoView({block:'center'})
    start.click()
  }
  function load(file) {
    if (!file || file.size!==bytes) { manual();return }
    const transfer=new DataTransfer()
    transfer.items.add(file)
    media.files=transfer.files
    media.dispatchEvent(new Event('change'))
  }
  media.addEventListener('change',()=>{
    const file=media.files[0]
    if (file?.size===bytes) {
      clip.addEventListener('error',manual,{once:true})
      clip.addEventListener('loadeddata',()=>{
        if (document.hidden) document.addEventListener('visibilitychange',begin)
        else begin()
      },{once:true})
    } else {
      manual()
      status.textContent='Choose the original second recording. This selection did not match.'
    }
  })
  preview.onloadeddata=()=>{
    if (preview.videoWidth!==1280 || preview.videoHeight!==720 || !save.href.startsWith('blob:')) return
    save.click()
    status.textContent='Download requested. Check Downloads for '+save.download+'. Use Save video if blocked.'
    status.scrollIntoView({block:'center'})
  }
  if (!hasFile) { manual();return }
  media.parentElement.hidden=true
  status.textContent='Loading the local Tirion recording. Keep this tab visible.'
  fetch('clip',{cache:'no-store'}).then(response=>{
    if (!response.ok) throw Error('Local clip unavailable')
    return response.blob()
  }).then(blob=>load(new File([blob],'planning.mp4',{type:'video/mp4'}))).catch(manual)
}

const file=findRecording()
const path=execFileSync(process.execPath,['docs/export-draft.mjs','--manual'],{encoding:'utf8'}).trim()
const page=readFileSync(path,'utf8')
if (!page.includes('Planning excerpt selected') || !page.includes('</script></body>')) throw Error('Studio needs updating')
const html=page.replace('media-src blob:',"connect-src 'self'; media-src blob:")
  .replace('</script></body>',()=>'\n'+finish.toString()+'\nfinish('+Boolean(file)+','+bytes+')\n</script></body>')
const route='/'+randomUUID()+'/'
const host='127.0.0.1'
let port
const server=createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  if (req.method==='GET' && req.headers.host===host+':'+port) {
    if (req.url===route) {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
      res.end(html)
      if (!file) server.close()
      return
    }
    if (file && req.url===route+'clip' && req.headers['sec-fetch-site']==='same-origin') {
      res.writeHead(200,{'Content-Type':'video/mp4','Content-Length':bytes})
      pipeline(createReadStream(file),res,()=>server.close())
      return
    }
  }
  res.writeHead(404).end()
})
server.listen(0,host,()=>{
  port=server.address().port
  const url='http://'+host+':'+port+route
  console.log('Opening the private video studio. Keep the tab visible for 2 minutes 8 seconds.')
  const browser=spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'})
  browser.on('error',()=>console.log('Open locally',url))
  browser.unref()
  setTimeout(()=>server.close(),120000).unref()
})
