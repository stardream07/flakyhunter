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
  'Write exactly one plain JavaScript function. Start with function inferReplay(rows) { and close the function at the end. Use only the rows argument and array methods.',
  'Input rows are validated objects. Each row has seed (integer), order (array of unique test name strings), failed (the failed test name or null if all passed). All orders contain the same names.',
  'Find the first failing row and first passing row in input order. If either is absent return null.',
  'The suspect is the failed name from the first failing row. Return null if any other row fails a different test.',
  'Filter names in the first order excluding the suspect. Keep names that come before the suspect on EVERY failing row and after the suspect on EVERY passing row. Compare positions in each row with indexOf.',
  'Unless exactly one name remains return null. Otherwise return {suspect, predecessor, bad, good} where predecessor is that name, bad is the first failing seed, good is the first passing seed.',
  'Only give the function definition. No example invocations, no JSON, no tool calls, no imports, no explanation.'
].join(' ')

export function draftSource(answer) {
  const text = answer.trim()
  const fenced = /^\x60{3}(?:js|javascript|mjs)?[ \t]*\r?\n([\s\S]*?)\r?\n\x60{3}$/i.exec(text)
  const body = (fenced?.[1] ?? text).trim().replace(/^export\s+(?=function\s)/,'')
  if (!/^function\s+inferReplay\s*\(\s*rows\s*\)\s*\{[\s\S]*\}$/.test(body) ||
      body.length>8000 || /[^\x09\x0a\x0d\x20-\x7e]|\x60{3}|invoke_deferred_tool/.test(body))
    throw Error('Expected one inferReplay function. No file installed. No code executed.')
  if (/\b(?:import|require|process|fetch|globalThis|console|eval|Function|constructor|__proto__|prototype|WebAssembly|export|this|setTimeout|setInterval|Buffer)\b|\\/.test(body))
    throw Error('Unexpected operation in Scout draft. No file installed.')
  // Format validation is not a sandbox. The operator must review the complete source.
  return '// Input validation by Flakehunter. Inference drafted with local Tirion.\n'+
    wrapper+'\n\n'+body+'\n'
}
