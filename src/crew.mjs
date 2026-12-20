import { agentStep, createOllamaChatProvider } from '@future-agi/omega-core'

function reviewer(registry, name, instructions, choices) {
  const model = createOllamaChatProvider({
    id:'local-'+name.toLowerCase(), model:'qwen2.5-coder:3b',
    baseUrl:'http://127.0.0.1:11434', numCtx:4096, totalTimeoutMs:90000,
    options:{temperature:0,num_predict:64},
    format:{type:'object',required:['decision'],additionalProperties:false,
      properties:{decision:{type:'string',enum:choices}}}
  })
  registry.register(model)
  return {id:name.toLowerCase()+'-review',name,model:model.id,tools:[],
    instructions:instructions+' Return one JSON object with field decision. Allowed decisions are '+choices.join(', ')}
}

export function createCrew(providers) {
  const scout = reviewer(providers,'Scout',
    'Identify the condition behind the failing price test from actual Vitest evidence. '+
    'Classify only if the failure consistently follows the same ordering and price passes alone.',
    ['coupon-before-price','price-before-coupon','uncertain'])
  const smith = reviewer(providers,'Smith',
    'Review the diagnosis against the replays. The cart is shared across tests. '+
    'Choose fresh-cart only if the coupon persists and reduces a later price. Otherwise abstain. Never change assertions.',
    ['fresh-cart','abstain'])
  return {
    agents:[scout,smith],
    steps:[
      agentStep('diagnose',scout,{input:'Observed scan and reproduction: {{nodes.reproduce.content.facts}}'}),
      agentStep('review',smith,{input:'Scout: {{nodes.diagnose.content}}. Check against {{nodes.reproduce.content.facts}}'})
    ]
  }
}

export function facts(read) {
  const summarize = row => ({
    seed:row.seed,order:row.checks.map(t=>t.name).join(' > '),
    price:row.checks.find(t=>t.name==='price').actual,pass:row.pass
  })
  const {rows,solo} = read('reproduce')
  return JSON.stringify({expected:10000,scan:Array.from({length:10},(_,i)=>summarize(read('scout-'+(i+1)))),
    replays:rows.map(summarize),alone:summarize(solo)})
}

function decision(input) {
  try {
    const result = typeof input === 'string' ? JSON.parse(input) : input
    return result?.decision
  } catch { return null }
}

export function approved({diagnosis,recommendation}) {
  return decision(diagnosis) === 'coupon-before-price' && decision(recommendation) === 'fresh-cart'
}
