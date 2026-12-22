import { expect, test } from 'vitest'
import { localModel } from '../src/local-model.mjs'
import { systemEnv, offlineEnv, tirionExecutable } from '../src/child-env.mjs'

test('model children get the local settings but no inherited credentials or runtime flags', () => {
  const windows = {SystemRoot:'Windows',PATH:'bin',USERPROFILE:'profile',TEMP:'tmp'}
  const blocked = ['GITHUB_TOKEN','SONAR_TOKEN','NODE_OPTIONS','API_KEY','HTTPS_PROXY']
  const extras = Object.fromEntries(blocked.map(name=>[name,`test value for ${name}`]))
  const parent = Object.freeze({...windows,...extras,TIRION_OFFLINE:'1',TIRION_SETTINGS_PATH:'private.toml',
    TIRION_DISABLE_TELEMETRY:'0',OLLAMA_HOST:'example.invalid'})
  expect(systemEnv(parent)).toEqual(windows)
  expect(offlineEnv(parent)).toEqual({...windows,TIRION_SETTINGS_PATH:'private.toml',
    TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:new URL(localModel.baseUrl).host})
})

test('offline mode must be explicit and the CLI can use default local settings', () => {
  expect(() => offlineEnv({})).toThrow(/OFFLINE/)
  expect(() => offlineEnv({TIRION_OFFLINE:'0'})).toThrow(/OFFLINE/)
  expect(offlineEnv({HOME:'home',TIRION_OFFLINE:'1'})).toEqual({
    HOME:'home',TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:new URL(localModel.baseUrl).host
  })
})

test('the model CLI must resolve to an absolute application path before launch', () => {
  expect(() => tirionExecutable({})).toThrow(/absolute path/)
  expect(() => tirionExecutable({FLAKEHUNTER_TIRION_EXE:'./tirion'})).toThrow(/absolute path/)
  expect(() => tirionExecutable({FLAKEHUNTER_TIRION_EXE:'/bin/other'})).toThrow(/absolute path/)
  const executable = tirionExecutable({HOME:'/home/user',LOCALAPPDATA:'C:/Users/example/AppData/Local'})
  const child = offlineEnv({TIRION_OFFLINE:'1',FLAKEHUNTER_TIRION_EXE:executable})
  expect(tirionExecutable(child)).toBe(executable)
})
