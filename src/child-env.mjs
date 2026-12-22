import { basename, isAbsolute, join } from 'node:path'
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
  if (parent.FLAKEHUNTER_TIRION_EXE) env.FLAKEHUNTER_TIRION_EXE = parent.FLAKEHUNTER_TIRION_EXE
  return {...env,TIRION_OFFLINE:'1',TIRION_DISABLE_TELEMETRY:'1',OLLAMA_HOST:new URL(localModel.baseUrl).host}
}

// Resolve the CLI before changing to a run directory. Never search that directory for a binary.
export function tirionExecutable(parent = process.env) {
  const windows = process.platform === 'win32'
  const name = windows ? 'tirion.exe' : 'tirion'
  const file = parent.FLAKEHUNTER_TIRION_EXE || (windows
    ? join(parent.LOCALAPPDATA || '', 'Programs', 'tirion', name)
    : join(parent.HOME || '', '.local', 'bin', name))
  if (!isAbsolute(file) || basename(file).toLowerCase() !== name)
    throw Error('Expected an absolute path to the installed Tirion CLI')
  return file
}
