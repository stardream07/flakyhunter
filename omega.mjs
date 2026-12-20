// Omega cookbook 39. Tool-only for the preset demonstration, model steps for offline shifts.
import { describe } from './src/diagnostic.mjs'
import { join } from 'node:path'
import { AgentWorkflowRunner, FileOmegaDurableTaskJournalStore, OmegaRuntime, ProviderRegistry, ToolRegistry,
  defineWorkflow, inputStep, toolStep, outputStep, tool } from '@future-agi/omega-core'
import { stages, perform, finish, read, write, key, team, runDirectory } from './src/worker.mjs'
import { createCrew, approved, facts } from './src/crew.mjs'

const registry = new ToolRegistry()
const providers = new ProviderRegistry()
const crew = team ? createCrew(providers) : {agents:[],steps:[]}
const steps = [inputStep()]
for (const stage of stages) {
  const review = team && stage === 'smith'
  if (review) steps.push(...crew.steps)
  const inputSchema = {hunt:'string'}
  const args = {hunt:'{{input.hunt}}'}
  if (review) {
    Object.assign(inputSchema,{diagnosis:'string',recommendation:'string'})
    Object.assign(args,{diagnosis:'{{nodes.diagnose.content}}',recommendation:'{{nodes.review.content}}'})
  }
  registry.register(tool({
    name:stage,description:'Run Flakehunter stage '+stage,inputSchema,
    // Test stages resume via persisted attempts. Never repeat an uncertain model request.
    annotations:{idempotent:stage !== 'smith'},
    execute:async input => {
      if (review && !read('decision')) {
        const accepted = approved(input)
        write('decision',{at:new Date().toISOString(),accepted,
          scout:accepted?'coupon-before-price':'review required',smith:accepted?'fresh-cart':'abstain'})
      }
      if (review && !read('decision')?.accepted) throw Error('Agent review inconclusive. No patch authorized.')
      await perform(stage)
      if (team && stage === 'reproduce') return {stage,done:true,facts:facts(read)}
      return {stage,done:true}
    }
  }))
  steps.push(toolStep(stage,stage,{arguments:args}))
}
steps.push(outputStep('final',{inputFrom:'nodes.report.content'}))
const workflow = defineWorkflow({id:'flakehunter',name:'Flakehunter',steps}).workflow
const runtime = new OmegaRuntime({tools:registry,providers,modelRetry:false})
const journal = {
  store:new FileOmegaDurableTaskJournalStore(join(runDirectory,'omega-tools.jsonl')),
  runId:key
}
const runner = new AgentWorkflowRunner({runtime,journal,agents:crew.agents,onEvent(event) {
  if (team && event.kind === 'workflow.step.started' && event.nodeKind === 'agent') {
    console.log(new Date().toISOString(),event.nodeId,'Local model running (up to 4 minutes)')
  }
  if (event.kind === 'workflow.checkpointed') write('omega',event.checkpoint)
}})
const checkpoint = read('omega')
if (!read('report')) {
  const result = checkpoint
    ? await runner.resume(workflow,{input:checkpoint.state.input},{checkpoint})
    : await runner.run(workflow,{input:{hunt:key}})
  if (!read('report')) {
    const summary = describe(read,result)
    write('failure',summary)
    throw Error('Workflow stopped. '+JSON.stringify(summary))
  }
}
finish()
