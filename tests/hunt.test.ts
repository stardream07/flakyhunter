import { test, expect } from 'vitest'
import { seeds, order, run, leaking, isolated, classify, evidence, acceptPatch, allowed } from '../src/hunt.mjs'
test('price fails only behind coupon', () => {
  const rows = seeds(10).map(s => run(s))
  expect(rows.filter(r => !r.pass).map(r => r.seed)).toEqual([1,3,5,8])
  expect(evidence(rows)).toBe(true)
  expect(classify(rows, 'price')).toBe('intermittent')
  expect(classify(rows, 'coupon')).toBe('stable')
  expect(classify(rows.slice(0,1), 'price')).toBe('consistent failure')
  expect(classify([], 'price')).toBe('incomplete')
  expect(run(1, leaking, ['price']).pass).toBe(true)
})
test('fresh cart fixes observed and unseen orders', () => {
  const sample = seeds(30)
  expect(new Set(sample.map(s => order(s).join())).size).toBe(30)
  for (const seed of sample) expect(run(seed, isolated).pass).toBe(true)
})
test('reject weakened checks and unrelated edits', () => {
  expect(acceptPatch(allowed)).toBe(true)
  for (const text of ['test.skip()',allowed+'; mutate()', 'retry(9)', '']) expect(acceptPatch(text)).toBe(false)
})
test('fixture executes each check in the requested order', () => {
  expect(run(1).checks.map(r => r.name)).toEqual(order(1))
  expect(() => order(0)).toThrow()
})
