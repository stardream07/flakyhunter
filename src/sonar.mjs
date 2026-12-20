// Only the newest analysis of main may speak for the published revision.
export function cloudClient({region = 'eu', token, send = fetch} = {}) {
  if (!['us','eu'].includes(region)) throw Error('SONAR_REGION must be eu or us')
  const base = region === 'us' ? 'https://sonarqube.us' : 'https://sonarcloud.io'
  return async (path, params) => {
    const url = new URL(base + '/api/' + path)
    url.search = new URLSearchParams(params)
    const result = await send(url, {
      redirect:'error', signal:AbortSignal.timeout(15000),
      headers:token ? {Authorization:'Bearer '+token} : {}
    })
    if (!result.ok) throw Error('SonarQube '+path+' returned '+result.status+'. Check region, key and access.')
    return result.json()
  }
}

export async function checkMain(request, key, revision) {
  const latest = async () => (await request('project_analyses/search',
    {project:key,branch:'main',ps:1})).analyses?.[0]
  const current = await latest()
  if (!current?.key || current.revision !== revision) throw Error('No matching analysis yet. Gate unverified.')
  const {projectStatus} = await request('qualitygates/project_status',{analysisId:current.key})
  const confirmed = await latest()
  if (confirmed?.key !== current.key || confirmed.revision !== revision)
    throw Error('Latest analysis changed during verification.')
  return {key,branch:'main',revision,analysis:current.key,status:projectStatus?.status ?? 'UNKNOWN',
    checked:new Date().toISOString()}
}
