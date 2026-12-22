// Interpret ordered observations only. Ignore fixture-specific metadata.
function observation(checks, names) {
  if (!Array.isArray(checks) || checks.length < 2 || (names && checks.length !== names.size))
    return null
  const positions = new Map()
  let failed = null
  for (const check of checks) {
    const name = check?.name
    if (typeof name !== 'string' || !name.trim() || positions.has(name) ||
        (names && !names.has(name)) || typeof check.pass !== 'boolean') return null
    positions.set(name,positions.size)
    if (!check.pass) {
      if (failed !== null) return null
      failed = name
    }
  }
  return {positions,failed}
}

export function selectReplay(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return null
  const seen = new Set()
  const observations = []
  let suspect, bad, good
  for (const row of rows) {
    const seed = row?.seed
    if (!Number.isSafeInteger(seed) || seed < 1 || seen.has(seed)) return null
    seen.add(seed)
    const current = observation(row.checks,observations[0]?.positions)
    if (!current) return null
    observations.push(current)
    if (current.failed === null) good ??= seed
    else {
      suspect ??= current.failed
      if (current.failed !== suspect) return null
      bad ??= seed
    }
  }
  if (bad === undefined || good === undefined) return null

  // A matching name must switch sides exactly when the suspect switches outcome.
  let predecessor
  for (const name of observations[0].positions.keys()) {
    if (name === suspect) continue
    const matches = observations.every(({positions,failed}) =>
      (positions.get(name) < positions.get(suspect)) === (failed !== null))
    if (!matches) continue
    if (predecessor !== undefined) return null
    predecessor = name
  }
  return predecessor === undefined ? null : {suspect,predecessor,bad,good}
}
