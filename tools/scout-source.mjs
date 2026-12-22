// This wrapper validates observations. Tirion supplies the inference function separately.
const wrapper = `export function selectReplay(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return null
  const normalized = []
  const seen = new Set()
  let names
  for (const row of rows) {
    if (!Number.isSafeInteger(row?.seed) || row.seed < 1 || seen.has(row.seed) ||
        !Array.isArray(row.checks) || row.checks.length < 2) return null
    seen.add(row.seed)
    const order = []
    let failed = null
    for (const test of row.checks) {
      if (typeof test?.name !== 'string' || !test.name.trim() || typeof test.pass !== 'boolean' ||
          (names && !names.has(test.name))) return null
      if (!test.pass) {
        if (failed !== null) return null
        failed = test.name
      }
      order.push(test.name)
    }
    names ??= new Set(order)
    if (names.size !== order.length || new Set(order).size !== order.length) return null
    normalized.push({seed:row.seed,order,failed})
  }
  return inferReplay(normalized)
}`

export const prompt = [
  'Answer this programming question from memory. Do not invoke any tool. Write one JavaScript code block defining function inferReplay(rows) { ... }. Use only the rows argument and array methods.',
  'Input rows are validated objects. Each row has seed (integer), order (array of unique test name strings), failed (the failed test name or null if all passed). All orders contain the same names.',
  'Find the first failing row and first passing row in input order. If either is absent return null.',
  'The suspect is the failed name from the first failing row. Return null if any other row fails a different test.',
  'Filter names in the first order excluding the suspect. Keep names that come before the suspect on EVERY failing row and after the suspect on EVERY passing row. Compare positions in each row with indexOf.',
  'Unless exactly one name remains return null. Otherwise return {suspect, predecessor, bad, good} where predecessor is that name, bad is the first failing seed, good is the first passing seed.',
  'Only give the function definition. No example invocations, no JSON, no tool calls, no imports, no explanation.'
].join(' ')

export function draftSource(answer) {
  let body = answer.trim()
  if (body.length > 32000 || /invoke_deferred_tool|\x1b|\x00/.test(body) || /^[\[{]/.test(body))
    throw Error('Unexpected reply or tool request. No code executed.')
  if (body.includes('```')) {
    const parts = body.split('```')
    if (parts.length !== 3 || /\bfunction\s+\w+\s*\(|=>|[{}]/.test(parts[0]+parts[2]))
      throw Error('Ambiguous Scout reply. Expected one JavaScript block.')
    const fenced = /^(?:js|javascript|mjs)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*$/i.exec(parts[1])
    if (!fenced) throw Error('Expected a JavaScript code block.')
    body = fenced[1].trim()
  }
  body = body.replace(/^export\s+(?=function\s)/,'').replace(/\s*;$/,'').trim()
  // A block-bodied arrow with the same parameter can use the same review path.
  body = body.replace(/^(?:export\s+)?const\s+inferReplay\s*=\s*(?:\(\s*rows\s*\)|rows)\s*=>\s*(?=\{)/,
    'function inferReplay(rows) ')
  if (!/^function\s+inferReplay\s*\(\s*rows\s*\)\s*\{[\s\S]*\}$/.test(body) ||
      body.length>8000 || /[^\x09\x0a\x0d\x20-\x7e]/.test(body))
    throw Error('Expected one inferReplay function. No file installed. No code executed.')
  if (/\b(?:import|require|process|fetch|globalThis|console|eval|Function|constructor|__proto__|prototype|WebAssembly|export|this|setTimeout|setInterval|Buffer)\b|\\/.test(body))
    throw Error('Unexpected operation in Scout draft. No file installed.')
  // Format validation is not a sandbox. The operator must review the complete source.
  return '// Input validation by Flakehunter. Inference drafted with local Tirion.\n'+
    wrapper+'\n\n'+body+'\n'
}

export function replySummary(answer) {
  const blocks = answer.split('```').length-1
  const shape = /invoke_deferred_tool/.test(answer) ? 'tool request' :
    /^[\[{]/.test(answer.trim()) ? 'JSON-like text' :
    /function\s+inferReplay\s*\(/.test(answer) ? 'named function' :
    answer.includes('=>') ? 'arrow syntax' : 'other text'
  return 'Reply format: '+shape+' | '+answer.length+' characters | '+blocks+' fence markers'
}
