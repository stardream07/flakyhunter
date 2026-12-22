import { localModel } from './local-model.mjs'

// Keep Git, Sonar and provider credentials out of model and test subprocesses.
const systemNames = [
  'PATH','SystemRoot','TEMP','TMP','TMPDIR','HOME','USERPROFILE','LOCALAPPDATA','APPDATA',
  'COMSPEC','PATHEXT','LANG','LC_ALL','XDG_CONFIG_HOME','XDG_DATA_HOME','XDG_STATE_HOME','XDG_CACHE_HOME'
]

export function systemEnv(parent = process.env) {
  return Object.fromEntries(systemNames
    .filter(name => typeof parent[name] === 'string' && parent[name].length > 0)
    .map(name => [name,parent[name]]))
}

export function offlineEnv(parent = process.env) {
  if (parent.TIRION_OFFLINE !== '1') throw Error('Local model requires TIRION_OFFLINE=1')
  const env = systemEnv(parent)
  if (parent.TIRION_SETTINGS_PATH) env.TIRION_SETTINGS_PATH = parent.TIRION_SETTINGS_PATH
  return {...env,TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:new URL(localModel.baseUrl).host}
}
