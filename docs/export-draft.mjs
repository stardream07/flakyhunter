// Rebuild every view from trusted source and verified local observations.
// No archived JavaScript is imported, evaluated or copied to the output.
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, lstatSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { readShift, checkShift, summarize, moviePage, getScene } from './demo.mjs'
import { renderReport } from '../tools/report.mjs'

function autoExport() {
  const get = id => document.getElementById(id)
  const start=get('start'), save=get('save'), status=get('status'), video=get('preview')
  get('media').parentElement.hidden=true
  get('resolution').parentElement.hidden=true
  start.hidden=true
  let downloaded=false
  const fallback=()=>{status.textContent='Check the video locally using Save video.'}
  video.onerror=fallback
  video.onloadeddata=()=>{
    if (downloaded) return
    if (video.videoWidth!==1280 || video.videoHeight!==720 || !save.href.startsWith('blob:')) {fallback();return}
    downloaded=true
    save.click()
    get('screen').hidden=true
    status.textContent='Download requested. Checking playback locally.'
    video.playbackRate=2
    video.play().catch(fallback)
  }
  video.onended=()=>{
    const seconds=Math.round(video.currentTime)
    if (!(seconds>=118 && seconds<=123)) {fallback();return}
    status.textContent='Playback passed · 1280 × 720 · '+seconds+' s. Check Downloads for '+save.download+
      '. If missing, use Save video. No Tirion recording included.'
  }
  function begin() {
    if (document.hidden) return
    document.removeEventListener('visibilitychange',begin)
    start.click()
  }
  document.addEventListener('visibilitychange',begin)
  begin()
}

function originalSummary(html) {
  const line=html.split(/\r?\n/).filter(s=>s.startsWith('player({') && s.endsWith('})'))
  if (line.length!==1) throw Error('Missing or ambiguous recorded summary')
  const data=JSON.parse(line[0].slice(7,-1))
  if (!Array.isArray(data.restart) || data.restart.length!==3 ||
    !data.restart.every(s=>typeof s==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\.\d{3}$/.test(s)))
    throw Error('Unexpected preset verification timestamps')
  return data
}

export function rebuild(app,data,saved,previous) {
  checkShift(data)
  if (!isDeepStrictEqual(data,saved)) throw Error('Export does not match the original audited shift.')
  const original=originalSummary(previous)
  const summary=summarize(data,original.restart)
  for(const key of ['seed','order','before','after','start','end','minutes','failures']) {
    if (!isDeepStrictEqual(original[key],summary[key])) throw Error('The stored video belongs to a different run.')
  }
  const studio=moviePage(summary,getScene(app))
  const marker='<!-- report-links -->'
  if(!app.includes(marker) || !studio.includes('</script></body>')) throw Error('Missing presentation hooks')
  return {
    'index.html':app.replace(marker,'<a href="morning.html">Morning report</a><a href="night-log.json">View execution log</a>'),
    'morning.html':renderReport(data),
    'night-log.json':JSON.stringify(data,null,2)+'\n',
    'studio.html':studio,
    'render.html':studio.replace('</script></body>',()=> '\n'+autoExport.toString()+'\nautoExport()\n</script></body>')
  }
}

const entries=dir=>readdirSync(dir,{withFileTypes:true})
// Pilot and full run can share a commit. Identify the exact window before auditing.
export function matchesWindow(header,key,saved) {
  return header?.key===key && header.live===true && header.rehearsal===false &&
    header.revision===saved.revision && header.started===saved.timing.start &&
    header.ended===saved.timing.end && header.completed===saved.rows.length
}

function findShift(saved) {
  const matches=[]
  for (const entry of entries('runs')) {
    if(!entry.isDirectory() || !/^[a-z0-9][a-z0-9_-]{0,30}$/i.test(entry.name)) continue
    let header
    try {
      const dir=join('runs',entry.name,'handover')
      if(!lstatSync(dir).isDirectory()) continue
      const file=join(dir,'morning.json')
      if(!lstatSync(file).isFile()) continue
      header=JSON.parse(readFileSync(file,'utf8'))
    } catch {continue}
    if (matchesWindow(header,entry.name,saved)) matches.push(entry.name)
  }
  if(matches.length!==1) throw Error('Expected one original shift matching the saved log.')
  return readShift(matches[0])
}

function generate() {
  if(!lstatSync('runs').isDirectory()) throw Error('Expected local runs directory.')
  const candidates=entries('runs').filter(e=>e.isDirectory() && /^private-demo-[a-zA-Z0-9]{6}$/.test(e.name))
  if(candidates.length!==1) throw Error('Expected one original demo folder. Preserve all saved copies.')
  const folder=join('runs',candidates[0].name)
  function read(name) {
    const path=join(folder,name)
    if(!lstatSync(path).isFile()) throw Error('Expected a regular saved file')
    return readFileSync(path,'utf8')
  }
  const saved=JSON.parse(read('night-log.json'))
  const files=rebuild(readFileSync('index.html','utf8'),findShift(saved),saved,read('demo.html'))
  const directory=mkdtempSync(join('runs','release-'))
  for(const [name,contents] of Object.entries(files)) writeFileSync(join(directory,name),contents,{flag:'wx'})
  const view=process.argv.includes('--review')?'index.html':process.argv.includes('--manual')?'studio.html':'render.html'
  console.log(resolve(directory,view))
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) generate()
