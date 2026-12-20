// Verify the baseline independently from any uncommitted fixture repair.
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
const key = process.argv[2] || process.env.SONAR_PROJECT_KEY
if (!key || !/^[a-zA-Z0-9_.:-]+$/.test(key)) throw Error('Usage: npm run gate -- YOUR_SONAR_PROJECT_KEY')
if (git('branch','--show-current') !== 'main' || git('status','--porcelain')) throw Error('Check a clean main checkout.')
const revision=git('rev-parse','HEAD')
if (revision!==git('ls-remote','origin','refs/heads/main').split(/\s+/)[0]) throw Error('Remote main differs from HEAD.')
const base = process.env.SONAR_REGION==='us' ? 'https://sonarqube.us' : 'https://sonarcloud.io'
async function request(path,params) {
  const url = new URL('/api/'+path,base)
  url.search = new URLSearchParams(params)
  const token = process.env.SONAR_TOKEN
  const result = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),
    headers:token?{Authorization:'Bearer '+token}:{}})
  if (!result.ok) throw Error('SonarQube '+path+' returned '+result.status+'. Check region, key and access.')
  return result.json()
}
const {analyses} = await request('project_analyses/search',{project:key,branch:'main',ps:1})
const current = analyses?.[0]
if (!current?.key || current.revision!==revision) throw Error('No matching analysis yet. Gate unverified.')
const {projectStatus} = await request('qualitygates/project_status',{analysisId:current.key})
const evidence = {key,revision,analysis:current.key,status:projectStatus?.status??'UNKNOWN',checked:new Date().toISOString()}
mkdirSync('runs',{recursive:true})
writeFileSync('runs/main-gate-'+revision+'.json',JSON.stringify(evidence,null,2))
console.log(evidence)
if (evidence.status!=='OK') process.exitCode=1
