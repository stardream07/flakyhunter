// A test order is the data needed to reproduce the defect.
export class Cart {
  constructor() { this.items = []; this.discount = 0 }
  add(cents) { this.items.push(cents); return this }
  coupon(percent) { this.discount = percent; return this }
  total() {
    return Math.round(this.items.reduce((sum, n) => sum + n, 0) *
      (100 - this.discount) / 100)
  }
}
export const leaking = () => {
  const shared = new Cart().add(10000)
  return () => shared
}
export const isolated = () => () => new Cart().add(10000)
export const cases = [
  ['coupon', 8000, cart => cart.coupon(20).total()],
  ['price', 10000, cart => cart.total()],
  ['empty', 0, () => new Cart().total()],
  ['sum', 550, () => new Cart().add(200).add(350).total()],
  ['free', 0, () => new Cart().add(200).coupon(100).total()],
  ['round', 76, () => new Cart().add(101).coupon(25).total()],
  ['zero', 125, () => new Cart().add(125).coupon(0).total()],
  ['quantity', 600, () => new Cart().add(300).add(300).total()]
]
export function order(seed) {
  if (!Number.isSafeInteger(seed) || seed < 1 || seed > 0xffffffff)
    throw new Error('Invalid seed')
  const ids = cases.map(([name]) => name)
  let x = Math.imul(seed, 0x9e3779b9) >>> 0
  for (let i = ids.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0
    const j = Math.floor(x / 4294967296 * (i + 1))
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
  }
  return ids
}
export function run(seed, factory = leaking, selected = order(seed)) {
  const fixture = factory()
  const checks = selected.map(name => {
    const spec = cases.find(row => row[0] === name)
    if (!spec) throw new Error('Unknown test')
    const [, expected, evaluate] = spec
    const actual = evaluate(fixture())
    return { name, expected, actual, pass: expected === actual }
  })
  return { seed, checks, pass: checks.every(row => row.pass) }
}
export function classify(rows, name) {
  const results = rows.map(row => row.checks.find(test => test.name === name)?.pass)
  if (!results.length || results.some(x => typeof x !== 'boolean')) return 'incomplete'
  if (results.every(Boolean)) return 'stable'
  return results.some(Boolean) ? 'intermittent' : 'consistent failure'
}
export function evidence(rows) {
  const suspect = classify(rows, 'price') === 'intermittent'
  const matches = rows.every(({checks}) => {
    const names = checks.map(test => test.name)
    return names.includes('coupon') && names.includes('price') &&
      (names.indexOf('coupon') < names.indexOf('price')) === !checks.find(t => t.name === 'price').pass &&
      checks.every(t => t.name === 'price' || t.pass)
  })
  return suspect && matches
}
export const original = 'export const fixture = leaking'
export const allowed = 'export const fixture = isolated'
export function acceptPatch(candidate) {
  return typeof candidate === 'string' && candidate.trim() === allowed
}
export function seeds(count, base = 1) {
  return Array.from({length: count}, (_, i) => base + i)
}
