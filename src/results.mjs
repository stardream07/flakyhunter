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

// The model selects a factory, never executable text. No selection means no edit.
export const factorySchema = {
  type:'object',required:['factory'],additionalProperties:false,
  properties:{factory:{type:'string',enum:['isolated','leaking','abstain']}}
}

export function tirionFactory(proc) {
  if (proc.error?.code === 'ETIMEDOUT' || proc.status === 143) throw Error('Tirion timeout')
  if (proc.error) throw Error('Tirion process error')
  let result
  try { result = JSON.parse(proc.stdout) } catch {
    throw Error(proc.status === 0 ? 'Invalid Tirion response' : 'Tirion stopped or denied permission')
  }
  if (result?.structured_output_error || result?.exit_classification === 'structured_output_invalid')
    throw Error('Tirion schema validation failed')
  if (proc.status !== 0 || (result?.exit_classification != null && result.exit_classification !== 'success'))
    throw Error('Tirion stopped or denied permission')
  if (result?.outcome?.status !== 'completed') throw Error('Incomplete Tirion result')
  const data = result.structured_output
  if (!data || Array.isArray(data) || typeof data !== 'object' ||
      Object.keys(data).length !== 1 || !Object.hasOwn(data,'factory') ||
      !factorySchema.properties.factory.enum.includes(data.factory)) throw Error('Tirion schema mismatch')
  if (data.factory === 'abstain') throw Error('Tirion abstained')
  if (data.factory !== 'isolated') throw Error('Tirion kept shared cart')
  return data.factory
}
