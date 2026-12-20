import { expect, test } from 'vitest'
import { approved } from '../src/crew.mjs'

test('repair requires a matching diagnosis and recommendation', () => {
  const diagnosis = '{"decision":"coupon-before-price"}'
  const recommendation = '{"decision":"fresh-cart"}'
  expect(approved({diagnosis,recommendation})).toBe(true)
  for (const input of ['{}','oops','{"decision":"uncertain"}','{"decision":"abstain"}']) {
    expect(approved({diagnosis:input,recommendation})).toBe(false)
    expect(approved({diagnosis,recommendation:input})).toBe(false)
  }
})
