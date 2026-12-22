import { expect, test } from 'vitest'
import { checkMain, cloudClient } from '../src/sonar.mjs'

function responses(status, after = 'a', revision = 'r') {
  let reads = 0
  return async (path, args) => {
    if (path === 'project_analyses/search') {
      expect(args).toEqual({project:'p',branch:'main',ps:1})
      return { analyses: [{ key: reads++ ? after : 'a', revision }] }
    }
    expect(args).toEqual({analysisId:'a'})
    return {projectStatus:{status}}
  }
}
test('only exact revision and stable analysis ID qualify', async () => {
  for (const status of ['OK','ERROR','NONE',undefined]) {
    const result = await checkMain(responses(status),'p','r')
    expect(result.status).toBe(status ?? 'UNKNOWN')
  }
  await expect(checkMain(responses('OK','a','stale'),'p','r')).rejects.toThrow(/matching/)
  await expect(checkMain(responses('OK','new'),'p','r')).rejects.toThrow(/changed/)
  await expect(checkMain(async () => ({analyses:[]}),'p','r')).rejects.toThrow(/matching/)
})
test('denied API access never returns a gate', async () => {
  const send = async (url, options) => {
    expect(url.origin).toBe('https://sonarqube.us')
    expect(options.redirect).toBe('error')
    return {ok:false,status:403}
  }
  await expect(checkMain(cloudClient({region:'us',send}),'p','r')).rejects.toThrow(/403/)
  expect(() => cloudClient({region:'typo'})).toThrow(/REGION/)
})

test('reports failed metric names and refuses a conflicting green gate', async ()=>{
  const conditions = [
    {status:'OK',metricKey:'coverage'},
    {status:'ERROR',metricKey:'new_bugs',actualValue:'2'}
  ]
  const request = status => async path => path === 'project_analyses/search'
    ? {analyses:[{key:'a',revision:'r'}]} : {projectStatus:{status,conditions}}
  const result = await checkMain(request('ERROR'),'p','r')
  expect(result.failedMetrics).toEqual(['new_bugs'])
  await expect(checkMain(request('OK'),'p','r')).rejects.toThrow(/Conflicting/)
})
