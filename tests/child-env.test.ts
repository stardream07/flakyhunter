import { expect, test } from 'vitest'
import { systemEnv, offlineEnv } from '../src/child-env.mjs'

test('model children get the local settings but no inherited credentials or runtime flags', () => {
  const windows = {SystemRoot:'Windows',PATH:'bin',USERPROFILE:'profile',TEMP:'tmp'}
  const parent = Object.freeze({...windows,TIRION_OFFLINE:'1',TIRION_SETTINGS_PATH:'private.toml',
    GITHUB_TOKEN:'omit',SONAR_TOKEN:'omit',NODE_OPTIONS:'omit',API_KEY:'omit',
    TIRION_DISABLE_TELEMETRY:'0',OLLAMA_HOST:'example.invalid',HTTPS_PROXY:'omit'})
  expect(systemEnv(parent)).toEqual(windows)
  expect(offlineEnv(parent)).toEqual({...windows,TIRION_SETTINGS_PATH:'private.toml',
    TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:'127.0.0.1:11434'})
})

test('offline mode must be explicit and the CLI can use default local settings', () => {
  expect(() => offlineEnv({})).toThrow(/OFFLINE/)
  expect(() => offlineEnv({TIRION_OFFLINE:'0'})).toThrow(/OFFLINE/)
  expect(offlineEnv({HOME:'home',TIRION_OFFLINE:'1'})).toEqual({
    HOME:'home',TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:'127.0.0.1:11434'
  })
})
