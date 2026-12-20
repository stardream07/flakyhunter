// Keep the preload and both Omega providers on the same local model and context.
export const localModel = Object.freeze({
  baseUrl:'http://127.0.0.1:11434', model:'qwen2.5-coder:3b', numCtx:4096, keepAlive:'20m'
})
export const reviewTimeoutMs = 240_000
const loadTimeoutMs = 180_000

export async function preload(send = fetch) {
  const {baseUrl,model,numCtx,keepAlive} = localModel
  const start = Date.now()
  let response
  try {
    response = await send(baseUrl+'/api/generate',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(loadTimeoutMs),
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model,stream:false,keep_alive:keepAlive,options:{num_ctx:numCtx}})
    })
    const data = await response.json()
    if (response.ok && data?.done === true && !data.error) return Date.now()-start
    if (/memory|allocation/i.test(String(data?.error))) throw Error('memory')
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError')
      throw Error('Local Ollama model load exceeded 180 seconds. No batch started.')
    if (error.message === 'memory') throw Error('Ollama could not allocate memory. Close unused apps and models.')
    if (!response) throw Error('Cannot reach Ollama on 127.0.0.1:11434. Check that it is running.')
  }
  throw Error('Ollama did not confirm model load (HTTP '+response.status+'). Check ollama list.')
}
