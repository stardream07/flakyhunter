import { expect, test } from 'vitest'
import { run, leaking, seeds } from '../src/hunt.mjs'
import { localModel, preload } from '../src/local-model.mjs'
import { approved, facts, reviewDecision, validateReview } from '../src/crew.mjs'

test('repair requires a matching diagnosis and recommendation', () => {
  const diagnosis = '{"decision":"coupon-before-price"}'
  const recommendation = '{"decision":"fresh-cart"}'
  expect(approved({diagnosis,recommendation})).toBe(true)
  for (const input of ['{}','oops','{"decision":"uncertain"}','{"decision":"abstain"}']) {
    expect(approved({diagnosis:input,recommendation})).toBe(false)
    expect(approved({diagnosis,recommendation:input})).toBe(false)
  }
})

test('the compact diagnosis retains counts and separates replays from the solo control', () => {
  const rows = seeds(10).map(seed => run(seed))
  const replay = {rows:[rows[0],rows[1],rows[0],rows[1]],solo:run(1,leaking,['price'])}
  const prompt = facts((id:string) => id==='reproduce' ? replay : rows[Number(id.slice(6))-1])
  expect(prompt).toContain('4x coupon-before-price price=8000 fail')
  expect(prompt).toContain('6x price-before-coupon price=10000 pass')
  expect(prompt).toContain('Replays: 2x coupon-before-price price=8000 fail')
  expect(prompt).toContain('Price alone=10000 pass')
  expect(prompt.length).toBeLessThan(300)
})

test('preload is loopback only and sends no prompt or evidence', async () => {
  const send = async (url:string,opts:RequestInit) => {
    expect(url).toBe('http://127.0.0.1:11434/api/generate')
    expect(opts.redirect).toBe('error')
    expect(JSON.parse(String(opts.body))).toEqual({model:localModel.model,stream:false,
      keep_alive:localModel.keepAlive,options:{num_ctx:localModel.numCtx}})
    return Response.json({done:true})
  }
  expect(await preload(send)).toBeGreaterThanOrEqual(0)
  await expect(preload(async()=>Response.json({done:false}))).rejects.toThrow(/confirm/)
  await expect(preload(async()=>{throw new DOMException('expired','TimeoutError')})).rejects.toThrow(/180 seconds/)
  await expect(preload(async()=>Response.json({error:'insufficient memory'},{status:500}))).rejects.toThrow(/allocate memory/)
})

test('a valid refusal retains both labels and never grants permission', () => {
  const diagnosis = '{"decision":"coupon-before-price"}'
  const review = reviewDecision({diagnosis,recommendation:'{"decision":"abstain"}'})
  expect(review).toEqual({scout:'coupon-before-price',smith:'abstain',accepted:false})
  expect(validateReview(review)).toBe(false)
  expect(() => validateReview({...review,accepted:true})).toThrow(/Invalid agent/)
  for (const recommendation of ['{}','oops','{"decision":"uncertain"}','{"decision":"abstain","extra":true}'])
    expect(reviewDecision({diagnosis,recommendation})).toBeNull()
  expect(() => validateReview(null)).toThrow(/Invalid agent/)
})
