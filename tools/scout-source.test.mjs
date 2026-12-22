import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completedText, tirionSelection } from '../src/results.mjs'
import { draftSource } from './scout-source.mjs'

const fn = 'function inferReplay(rows) { return null }'
const response = (final_text,extra={}) => ({
  status:0,stdout:JSON.stringify({outcome:{status:'completed'},final_text,...extra})
})

test('accept only plain or single-fenced JavaScript in the expected shape',()=>{
  const source = draftSource(fn)
  assert.match(source,/export function selectReplay\(rows\)/)
  assert.equal(source.endsWith(fn+'\n'),true)
  assert.equal(draftSource('```javascript\r\nexport '+fn+'\r\n```'),source)
  for (const text of ['{"name":"invoke_deferred_tool","arguments":{"name":"selectReplay"}}',
    'Example: '+fn,fn+'\nHere is how it works',fn.replace('rows','data'),fn.repeat(250),
    fn.replace('null','process.env'),fn.replace('null','fetch()'),fn.replace('null','\x1b[31m')])
    assert.throws(()=>draftSource(text))
})

test('require successful completion and keep the repair choice separate',()=>{
  assert.equal(completedText(response(fn)),fn)
  assert.deepEqual(tirionSelection(response(fn)),{factory:null,rejection:'invalid-format'})
  for (const proc of [{...response(fn),status:1},response(''),response(fn,{outcome:{status:'cancelled'}}),
    response(fn,{structured_output:{}}),{status:0,stdout:'broken'}])
    assert.throws(()=>completedText(proc))
})
