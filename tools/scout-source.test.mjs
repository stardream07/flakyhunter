import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completedText, tirionSelection } from '../src/results.mjs'
import { lastScoutReply } from './scout-history.mjs'
import { draftSource, replySummary } from './scout-source.mjs'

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

test('allow one explained JS block, reject competing code and tool requests',()=>{
  const block = '```js\n'+fn+';\n```'
  assert.equal(draftSource('Here is inferReplay(rows).\n'+block+'\nIt checks order.'),draftSource(fn))
  for (const text of [block+'\n'+block,block+'\n'+fn,'invoke_deferred_tool\n'+block,
    block.replace('```js','```json'),block.slice(0,-1)]) assert.throws(()=>draftSource(text))
  assert.equal(draftSource('const inferReplay = (rows) => { return null };'),draftSource(fn))
  assert.throws(()=>draftSource('const inferReplay = (rows) => process.env'))
  assert.match(replySummary('{"name":"invoke_deferred_tool"}'),/tool request/)
  assert.equal(replySummary('private detail').includes('private detail'),false)
})

test('recover only the final response from a single Scout conversation',()=>{
  const user = {source:'user',message:'Write function inferReplay(rows) { ... }'}
  const agent = {source:'agent',message:fn}
  assert.equal(lastScoutReply({steps:[user,agent]}),fn)
  assert.equal(lastScoutReply({steps:[user,{...agent,message:[{type:'text',text:fn}]}]}),fn)
  for (const steps of [[],[agent],[user],[user,agent,user,agent],[user,{...agent,tool_calls:[{}]}],
    [{...user,message:'other conversation'},agent]]) assert.throws(()=>lastScoutReply({steps}))
})
