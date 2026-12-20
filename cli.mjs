import { stages, perform, finish } from './src/worker.mjs'
for (const stage of stages) await perform(stage)
finish()
