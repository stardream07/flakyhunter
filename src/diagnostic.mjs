import { reviewOnlyResult } from './results.mjs'

// Only report known labels and counts. Never print raw provider errors, model responses or paths.
const stages = ['input','scout','reproduce','diagnose','review','smith','verify','report','final']
const decisions = ['coupon-before-price','price-before-coupon','uncertain','fresh-cart','abstain']

function choice(value) {
  if (value == null) return 'missing'
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    return decisions.includes(parsed?.decision) ? parsed.decision : 'unrecognized'
  } catch { return 'invalid JSON' }
}

export function category(message) {
  const text = String(message ?? '')
  const patterns = [
    [/timed? ?out|deadline|timeout|ETIMEDOUT/i,'timeout'],
    [/ECONNREFUSED|fetch failed|connection refused|ECONNRESET|socket hang up/i,'local connection failed'],
    [/out of memory|more system memory|insufficient memory|memory allocation|not enough memory/i,'insufficient memory'],
    [/context (?:window|length)|too many tokens|context_length/i,'context limit'],
    [/model.*not found|unknown model/i,'model unavailable'],
    [/does not support tools|tool calling.*unsupported/i,'tools unsupported'],
    [/invalid agent decision/i,'invalid agent response'],
    [/conflicting deferred/i,'conflicting review evidence'],
    [/agent review inconclusive|missing agent approval/i,'agent abstention'],
    [/proposal outside|rejected proposal/i,'patch rejected'],
    [/Tirion abstained/i,'Tirion abstained'],
    [/Tirion kept shared cart/i,'Tirion selected the unchanged factory'],
    [/Tirion schema/i,'Tirion structured answer invalid'],
    [/Tirion process error/i,'Tirion process error'],
    [/Tirion stopped or denied permission/i,'Tirion CLI failure (legacy record, cause unknown)'],
    [/Tirion permission refused/i,'Tirion permission refused'],
    [/Tirion connection lost/i,'Tirion lost its local connection'],
    [/Tirion budget limit/i,'Tirion budget limit'],
    [/Tirion step limit/i,'Tirion step limit'],
    [/Tirion argument error/i,'Tirion rejected CLI arguments'],
    [/Tirion provider missing/i,'Tirion provider missing'],
    [/Tirion model unavailable/i,'Tirion local model unavailable'],
    [/Tirion executable missing/i,'Tirion executable missing'],
    [/Tirion cancelled/i,'Tirion cancelled'],
    [/Tirion answer outside choices/i,'Tirion returned more than one choice or unexpected text'],
    [/Tirion unclassified failure/i,'Tirion failed without a recognized reason'],
    [/invalid Tirion response/i,'Tirion returned invalid JSON'],
    [/incomplete Tirion result/i,'Tirion result incomplete'],
    [/journal|indeterminate/i,'journal requires review'],
    [/schema|invalid (?:input|argument)|validation/i,'schema or input error'],
    [/Vitest|candidate regression|verification failed/i,'test execution or verification failed'],
    [/not reproducible|no matching order dependency/i,'insufficient evidence']
  ]
  return patterns.find(([pattern])=>pattern.test(text))?.[1] ?? 'unclassified'
}

export function describe(read, result) {
  const state = read('omega')?.state ?? {}
  const steps = result?.steps ?? state.steps ?? []
  const failed = steps.findLast(step => step.status === 'failed' || step.toolResult?.ok === false)
  const last = steps.at(-1)
  const node = failed?.nodeId ?? last?.nodeId
  const declined = read('declined')
  const decision = read('decision')
  const requested = Boolean(read('requested'))
  const proposed = Boolean(read('proposal'))
  const selection = read('selection')
  const exit = declined?.status ?? selection?.status
  const message = declined?.reason ?? failed?.error ?? failed?.toolResult?.error
  const response = id => state.nodes?.[id]?.content ?? steps.findLast(s=>s.nodeId===id)?.output?.content
  const count = (stage,total,offset) =>
    Array.from({length:total},(_,i)=>read(stage+'-'+(i+offset))).filter(Boolean).length
  const report = read('report')
  const held = decision?.accepted === true && reviewOnlyResult(read('requested'),selection)
  const deferred = !failed && report?.outcome === 'deferred' && !proposed && !declined &&
    (held || (decision?.accepted === false && !requested && !selection))
  const verified = !failed && report?.after?.suite === 'passed' && report?.after?.checks === 240 &&
    count('verify',30,1) === 30
  const reason = held && !failed && !proposed && !declined ?
    (selection.rejection ? 'Tirion reply rejected for invalid format' :
      selection.factory === 'leaking' ? 'Tirion selected the unchanged factory' : 'Tirion abstained') :
    deferred ? 'deferred for review' : verified ? 'candidate verified' :
    decision?.accepted === false && !message ? 'agent abstention' : category(message)
  return {
    [failed ? 'failedStep' : 'lastRecordedStep']:stages.includes(node) ? node : 'unknown',
    reason,
    scan:count('scout',10,1),replays:count('reproduce',5,0),verified:count('verify',30,1),
    scout:choice(response('diagnose')),smith:choice(response('review')),
    agentApproval:typeof decision?.accepted==='boolean' ? decision.accepted : 'missing',
    tirionRequestMarker:requested,proposalSaved:proposed,
    tirionExit:Number.isInteger(exit) ? exit : null,
    action:deferred ? 'Review the saved decision. No repair attempted.' :
      held && !proposed && !declined ? 'Decision recorded. Inspect the interrupted batch without repeating the request.' :
      requested && !proposed && !declined ? 'Uncertain Tirion outcome. Do not retry.' :
      verified ? 'Review the candidate report and journal.' : 'Inspect this batch before starting another run.'
  }
}

// The scheduler may be the only process able to write if the worker fails during startup.
export function workerExit(job,folderPresent) {
  const code = job.error?.code
  const signal = job.signal
  return {
    folderPresent,
    status:Number.isInteger(job.status) ? job.status : null,
    signal:typeof signal === 'string' && /^SIG[A-Z0-9]{1,12}$/.test(signal) ? signal : null,
    error:['EACCES','EAGAIN','EMFILE','ENFILE','ENOENT','ENOMEM','ENOSPC','EPERM','ETIMEDOUT']
      .includes(code) ? code : job.error ? 'other' : null
  }
}

export function missingBatch(key,state) {
  const index = state?.active?.index
  const match = Number.isInteger(index) && state.identity?.key+'-b'+String(index).padStart(2,'0') === key
  if (!match) return {batch:key,reason:'Batch folder missing. Check the shift ID and current directory.'}
  const eligible = index === 27 && state.batches?.length === 27 && state.interrupted &&
    state.identity.priorRepair && state.batches.every(b=>b.outcome==='verified')
  return {
    batch:key,reason:'Batch folder missing',completed:state.batches?.length,
    interrupted:state.interrupted ?? null,worker:state.active.worker ?? null,
    action:eligible ? 'Preserve this checkout. Check the ledger with tools/recover-last.mjs before recovery.' :
      'Inspect the shift handover. Do not repeat an uncertain model request.'
  }
}
