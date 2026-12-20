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

export function tirionLine(proc) {
  if (proc.error?.code === 'ETIMEDOUT' || proc.status === 143) throw Error('Tirion timeout')
  if (proc.error || proc.status !== 0) throw Error('Tirion stopped or denied permission')
  let result
  try { result = JSON.parse(proc.stdout) } catch { throw Error('Invalid Tirion response') }
  if (typeof result?.final_text !== 'string' || !result.final_text.trim() ||
      !['success','completed'].includes(result.outcome)) throw Error('Incomplete Tirion result')
  return result.final_text.trim()
}
