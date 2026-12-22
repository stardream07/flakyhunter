import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import { checkSelector } from './scout-contract.mjs'

const moduleURL = process.argv[2] ? pathToFileURL(process.argv[2]) : new URL('../src/select-replay.mjs',import.meta.url)
if (!existsSync(moduleURL)) throw Error('Scout module missing. Check the checkout or the supplied draft path.')
const {selectReplay} = await import(moduleURL.href)
const result = checkSelector(selectReplay)
console.log('Scout passed',result.checks,'checks including',result.samples,'planned order samples.')
