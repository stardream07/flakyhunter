// Intentionally separate from npm test. Each invocation starts a clean process.
import { test, expect } from 'vitest'
import { cases, order } from '../src/hunt.mjs'
import { fixture } from '../src/fixture.mjs'
const getCart = fixture()
const sequence = process.env.HUNT_ONLY === 'price' ? ['price'] : order(Number(process.env.HUNT_SEED))
for (const name of sequence) {
  const spec = cases.find(row => row[0] === name)!
  test(name, () => {
    const evaluate = spec[2] as (cart: unknown) => number
    expect(evaluate(getCart())).toBe(spec[1])
  })
}
