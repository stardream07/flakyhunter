// Require actual runner evidence. A setup failure or unrelated failure cannot implicate the coupon.
export function observe(result, selected, exitCode) {
  const files = result?.testResults
  const tests = files?.[0]?.assertionResults
  if (files?.length !== 1 || !Array.isArray(tests) || tests.length !== selected.length || !tests.length ||
      result.numRuntimeErrorTestSuites > 0) throw Error('Missing or incomplete Vitest report')
  const checks = tests.map((t, i) => {
    if (t.title !== selected[i] || !['passed','failed'].includes(t.status))
      throw Error('Unexpected order, skipped test or incomplete result')
    const check = {name:t.title,pass:t.status === 'passed',ms:t.duration ?? 0}
    if (!check.pass) {
      // Retain only the numeric assertion, never a path, source excerpt or stack.
      const message = t.failureMessages?.join(' ') ?? ''
      const match = /expected (\d+) to be (\d+)/i.exec(message.replace(/\x1b\[[0-9;]*m/g,''))
      if (!match) throw Error('Unrecognized Vitest failure. Review the private report.')
      check.actual = Number(match[1])
      check.expected = Number(match[2])
    }
    return check
  })
  const pass = checks.every(t => t.pass)
  if (exitCode !== (pass ? 0 : 1) || result.success !== pass)
    throw Error('Vitest exit and assertions disagree')
  return {checks,pass,exitCode,ms:checks.reduce((n,t) => n+t.ms,0)}
}

// Only a fixed label can cross the boundary from a CLI response into a candidate.
const cliFailure = new Map([
  ['permission_fail','Tirion permission refused'],
  ['connection_lost','Tirion connection lost'],
  ['structured_output_invalid','Tirion schema validation failed'],
  ['budget_cap','Tirion budget limit'],
  ['cancelled','Tirion cancelled'],
  ['incomplete','Incomplete Tirion result']
])

function refusal(proc, result) {
  const known = cliFailure.get(result?.exit_classification)
  if (known) return known
  if (proc.status === 75) return 'Tirion connection lost'
  if (proc.status === 2) return 'Tirion argument error'
  if (proc.status === 130) return 'Tirion cancelled'
  // Classify errors locally. Never save stderr, paths, session data or model prose.
  const details = [result?.outcome?.reason,result?.error?.message,proc.stderr]
    .filter(s=>typeof s==='string').join(' ')
  const patterns = [
    [/permission_fail|permission denied|permission refused|approval required/i,'Tirion permission refused'],
    [/out of memory|requires more system memory|memory allocation/i,'Tirion insufficient memory'],
    [/context (?:length|window|limit)|prompt too long|too many tokens/i,'Tirion context limit'],
    [/no provider|provider not configured/i,'Tirion provider missing'],
    [/model.*not found/i,'Tirion model unavailable'],
    [/connection refused|ECONNREFUSED|connection_lost/i,'Tirion connection lost'],
    [/unexpected argument|unknown (?:flag|option)|invalid argument/i,'Tirion argument error'],
    [/structured_output_invalid|output.schema validation/i,'Tirion schema validation failed'],
    [/step_limit|step limit/i,'Tirion step limit'],
    [/timed out|timeout elapsed/i,'Tirion timeout']
  ]
  return patterns.find(([pattern])=>pattern.test(details))?.[1] ?? 'Tirion unclassified failure'
}

class InvalidFactoryText extends Error {}

function label(text) {
  if (typeof text !== 'string') throw Error('Incomplete Tirion result')
  let answer = text.trim()
  // A single wrapped label is fine. Never search a paragraph or code block for a keyword.
  const wrapped = /^(\x60|\*\*)([a-z]+)\1[.]?$/i.exec(answer)
  if (wrapped) answer = wrapped[2]
  if (!answer) throw Error('Incomplete Tirion result')
  if (!/^(isolated|leaking|abstain)[.]?$/i.test(answer)) throw new InvalidFactoryText('Tirion answer outside choices')
  return answer.toLowerCase().replace(/[.]$/,'')
}

export function completedText(proc) {
  if (proc.error?.code === 'ETIMEDOUT' || proc.status === 143) throw Error('Tirion timeout')
  if (proc.error?.code === 'ENOENT') throw Error('Tirion executable missing')
  if (proc.error || proc.signal) throw Error('Tirion process error')
  let result
  try { result = JSON.parse(proc.stdout) } catch {
    throw Error(proc.status === 0 ? 'Invalid Tirion response' : refusal(proc,null))
  }
  if (result?.structured_output_error) throw Error('Tirion schema validation failed')
  if (proc.status !== 0 || (result?.exit_code != null && result.exit_code !== 0) ||
      (result?.exit_classification != null && result.exit_classification !== 'success'))
    throw Error(refusal(proc,result))
  if (result?.outcome?.status !== 'completed') throw Error('Incomplete Tirion result')
  if (result.structured_output != null) throw Error('Tirion answer outside choices')
  if (typeof result.final_text !== 'string' || !result.final_text.trim()) throw Error('Incomplete Tirion result')
  return result.final_text
}

export function tirionChoice(proc) {
  return label(completedText(proc))
}

// Only nonempty text from an otherwise completed CLI call may be held for format review.
export function tirionSelection(proc) {
  try { return {factory:tirionChoice(proc)} }
  catch (error) {
    if (!(error instanceof InvalidFactoryText)) throw error
    return {factory:null,rejection:'invalid-format'}
  }
}

function completedChoice(request,selection) {
  return request?.mode === 'tirion' && request.contract === 'factory-word-v3' &&
    selection?.contract === request.contract && selection.status === 0
}

export function reviewOnlyResult(request,selection) {
  return noChangeChoice(request,selection) || (completedChoice(request,selection) &&
    selection.factory === null && selection.rejection === 'invalid-format')
}

export function noChangeChoice(request,selection) {
  return completedChoice(request,selection) && !selection.rejection &&
    ['leaking','abstain'].includes(selection.factory)
}
