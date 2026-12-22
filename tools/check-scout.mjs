import { lstatSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { selectReplay } from '../src/select-replay.mjs'
import { checkSelector } from './scout-contract.mjs'

async function reviewedDraft(folder) {
  if (!/^scout-(?:review|draft)-[a-zA-Z0-9_-]{6}$/.test(folder))
    throw Error('Expected a local Scout draft folder name')
  const dir = join('runs',folder)
  const path = join(dir,'select-replay.mjs')
  if (!lstatSync('runs').isDirectory() || !lstatSync(dir).isDirectory() || !lstatSync(path).isFile())
    throw Error('Expected a regular file inside a private draft directory')
  const draft = await import(pathToFileURL(path).href)
  return draft.selectReplay
}

const args = process.argv.slice(2)
if (args.length && (args.length!==2 || args[0]!=='--reviewed-draft'))
  throw Error('Use node tools/check-scout.mjs to check the installed selector')
const result = checkSelector(args.length ? await reviewedDraft(args[1]) : selectReplay)
console.log('Scout passed',result.checks,'checks including',result.samples,'planned order samples.')
