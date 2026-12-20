import { agentStep, createOllamaChatProvider } from '@future-agi/omega-core'

import { localModel, reviewTimeoutMs } from './local-model.mjs'

const diagnoses = ['coupon-before-price','price-before-coupon','uncertain']
const recommendations = ['fresh-cart','abstain']

function reviewer(registry, name, instructions, choices) {
  const model = createOllamaChatProvider({
    ...localModel,id:'local-'+name.toLowerCase(),totalTimeoutMs:reviewTimeoutMs,
    options:{temperature:0,num_predict:32},
    format:{type:'object',required:['decision'],additionalProperties:false,
      properties:{decision:{type:'string',enum:choices}}}
  })
  registry.register(model)
  return {id:name.toLowerCase()+'-review',name,model:model.id,tools:[],
    instructions:instructions+' Return one JSON object with field decision. Allowed decisions are '+choices.join(', ')}
}

export function createCrew(providers) {
  const scout = reviewer(providers,'Scout',
    'Which order consistently fails the price check? '+
    'Choose uncertain if the replays disagree or price alone fails.',
    diagnoses)
  const smith = reviewer(providers,'Smith',
    'Review the diagnosis against the replays. The cart is shared. Coupon applies a 20% discount. Fresh-cart resets the discount per test. '+
    'Choose fresh-cart only if the coupon persists and reduces a later price. Otherwise abstain. Never change assertions.',
    recommendations)
  return {
    agents:[scout,smith],
    steps:[
      agentStep('diagnose',scout,{input:'Observed scan and reproduction: {{nodes.reproduce.content.facts}}'}),
      agentStep('review',smith,{input:'Scout: {{nodes.diagnose.content}}. Check against {{nodes.reproduce.content.facts}}'})
    ]
  }
}

// Preserve every raw observation on disk. Group only identical order/price outcomes for the model.
function summarize(rows) {
  const groups = new Map()
  for (const row of rows) {
    const names = row.checks.map(test => test.name)
    const price = names.indexOf('price')
    const coupon = names.indexOf('coupon')
    if (price < 0 || coupon < 0) throw Error('Missing price or coupon evidence')
    const order = coupon < price ? 'coupon-before-price' : 'price-before-coupon'
    const key = order+' price='+row.checks[price].actual+' '+(row.pass?'pass':'fail')
    groups.set(key,(groups.get(key) ?? 0)+1)
  }
  return [...groups].map(([key,count])=>count+'x '+key).join(', ')
}

export function facts(read) {
  const {rows,solo} = read('reproduce')
  const scan = Array.from({length:10},(_,i)=>read('scout-'+(i+1)))
  const price = solo.checks.find(t=>t.name==='price')
  if (!price || solo.checks.length !== 1 || rows.length !== 4) throw Error('Incomplete replay evidence')
  return 'Expected price='+price.expected+'. Scan: '+summarize(scan)+
    '. Replays: '+summarize(rows)+'. Price alone='+price.actual+' '+(price.pass?'pass':'fail')+'.'
}

function decision(input) {
  try {
    const result = typeof input === 'string' ? JSON.parse(input) : input
    return result && Object.keys(result).length === 1 ? result.decision : null
  } catch { return null }
}

export function reviewDecision({diagnosis,recommendation}) {
  const scout = decision(diagnosis)
  const smith = decision(recommendation)
  if (!diagnoses.includes(scout) || !recommendations.includes(smith)) return null
  return {scout,smith,accepted:scout === 'coupon-before-price' && smith === 'fresh-cart'}
}

export function approved(input) {
  return reviewDecision(input)?.accepted === true
}

export function validateReview(record) {
  const review = reviewDecision({
    diagnosis:{decision:record?.scout},recommendation:{decision:record?.smith}
  })
  if (!review || review.accepted !== record.accepted) throw Error('Invalid agent decision')
  return review.accepted
}
