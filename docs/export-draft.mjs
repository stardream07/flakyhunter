// Run from the project root after the private demo has been generated.
// Open the returned path. Add --manual to attach a clip instead of auto-rendering. No worker or server starts.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import { scenes } from './demo.mjs'

function exportDraft() {
  const get = id => document.getElementById(id)
  const start = get('start'), save = get('save'), status = get('status')
  const preview = document.createElement('video')
  preview.controls = true
  preview.muted = true
  preview.playsInline = true
  preview.hidden = true
  get('media').parentElement.hidden = true
  start.hidden = true
  get('screen').after(preview)
  let downloaded = false
  const fallback = () => {
    status.textContent = 'Playback could not be checked. Use Save video to inspect the file locally.'
  }
  const ready = new MutationObserver(() => {
    if (save.hidden || !save.href.startsWith('blob:')) return
    ready.disconnect()
    preview.onerror = fallback
    preview.onloadeddata = () => {
      if (downloaded) return
      if (preview.videoWidth !== 1280 || preview.videoHeight !== 720) { fallback(); return }
      downloaded = true
      save.click()
      get('screen').hidden = true
      preview.hidden = false
      preview.style.width = '100%'
      status.textContent = 'Download requested. Checking playback locally. Keep this tab open.'
      preview.playbackRate = 2
      preview.play().catch(fallback)
    }
    preview.onended = () => {
      const seconds = Math.round(preview.currentTime)
      if (!(seconds >= 92 && seconds <= 97)) { fallback(); return }
      status.textContent = 'Playback passed · 1280 × 720 · ' + seconds +
        ' s. Check Downloads for ' + save.download + '. If missing, use Save video. Draft has no Tirion footage.'
    }
    preview.src = save.href
  })
  ready.observe(save,{attributes:true,attributeFilter:['hidden','href']})
  function begin() {
    if (document.hidden) return
    document.removeEventListener('visibilitychange',begin)
    start.click()
  }
  document.addEventListener('visibilitychange',begin)
  begin()
}

function renderCopy(page,manual) {
  if (!page.includes('<title>Flakehunter · Private review</title>') ||
      !page.includes('id="start"') || !page.includes('id="save"') ||
      !page.includes('function player(data)') || !page.includes('</script></body></html>'))
    throw Error('Expected an existing Flakehunter private demo.')
  // Refresh captions only in the new copy. Preserve the audited payload and original page.
  const from = page.indexOf('function scenes(d)')
  const to = page.indexOf('function player(data)',from)
  if (from < 0 || to <= from) throw Error('Unknown demo caption format.')
  const updated = page.slice(0,from) + scenes.toString() + '\n' + page.slice(to)
  if (manual) return updated
  return updated.replace('</script></body></html>', () =>
    '\n' + exportDraft.toString() + '\nexportDraft()\n</script></body></html>')
}

function locate() {
  const candidates = readdirSync('runs',{withFileTypes:true})
    .filter(e=>e.isDirectory() && /^private-demo-[a-zA-Z0-9]{6}$/.test(e.name))
  if (candidates.length !== 1) throw Error('Expected exactly one private demo folder. Use the original demo page instead.')
  const directory = resolve('runs',candidates[0].name)
  const files = readdirSync(directory,{withFileTypes:true})
  if (!files.some(f=>f.name==='demo.html' && f.isFile())) throw Error('Missing local demo page.')
  return directory
}

const directory = locate()
const source = readFileSync(resolve(directory,'demo.html'),'utf8')
const output = resolve(directory,'draft-'+randomUUID()+'.html')
writeFileSync(output,renderCopy(source,process.argv.includes('--manual')),{flag:'wx'})
console.log(output)
