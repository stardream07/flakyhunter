// Based on Future AGI Omega cookbook 39, using the public npm scope.
import { AgentWorkflowRunner, OmegaRuntime, ProviderRegistry, ToolRegistry,
  defineWorkflow, inputStep, toolStep, outputStep, tool } from '@future-agi/omega-core'
import { stages, perform, finish, read, write, key } from './src/worker.mjs'

const registry = new ToolRegistry()
for (const stage of stages) {
  registry.register(tool({
    name: stage, description: 'Run Flakehunter stage ' + stage,
    inputSchema: { hunt: 'string' },
    execute: async () => { await perform(stage); return { stage, done: true } }
  }))
}
const workflow = defineWorkflow({
  id: 'flakehunter', name: 'Flakehunter',
  steps: [inputStep(), ...stages.map(s => toolStep(s, s, {
    arguments: { hunt: '{{input.hunt}}' }
  })), outputStep('final',{ inputFrom:'nodes.report.content' })]
}).workflow
const runtime = new OmegaRuntime({ tools: registry, providers: new ProviderRegistry() })
const runner = new AgentWorkflowRunner({ runtime, agents: [], onEvent(event) {
  if (event.kind === 'workflow.checkpointed') write('omega', event.checkpoint)
}})
const checkpoint = read('omega')
if (!read('report')) {
  const result = checkpoint
    ? await runner.resume(workflow, {input: checkpoint.state.input}, {checkpoint})
    : await runner.run(workflow, {input:{hunt:key}})
  if (!read('report')) throw Error('Workflow stopped before report. Check the logs. ' + result.status)
}
finish()
