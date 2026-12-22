// Verify the baseline independently from any uncommitted fixture repair.
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { checkMain, cloudClient } from './src/sonar.mjs'
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim()
const key = process.argv[2] ?? process.env.SONAR_PROJECT_KEY ?? 'stardream07_flakyhunter'
if (!key || !/^[a-zA-Z0-9_.:-]+$/.test(key)) throw Error('Usage: npm run gate -- YOUR_SONAR_PROJECT_KEY')
function publishedRevision() {
  if (git('branch','--show-current') !== 'main' || git('status','--porcelain')) throw Error('Check a clean main checkout.')
  const revision = git('rev-parse','HEAD')
  if (revision !== git('ls-remote','origin','refs/heads/main').split(/\s+/)[0]) throw Error('Remote main differs from HEAD.')
  return revision
}
const revision = publishedRevision()
const region = process.env.SONAR_REGION || 'eu'
const request = cloudClient({region,token:process.env.SONAR_TOKEN})
const evidence = {...await checkMain(request,key,revision),region}
if (publishedRevision() !== revision) throw Error('Checkout moved during analysis.')
mkdirSync('runs',{recursive:true})
writeFileSync('runs/main-gate-'+revision+'.json',JSON.stringify(evidence,null,2))
console.log('Main quality gate:', ['OK','ERROR','WARN','NONE'].includes(evidence.status) ? evidence.status : 'UNKNOWN')
console.log('Failing conditions:',evidence.failedMetrics.length,'Details saved in the local gate file.')
if (evidence.status!=='OK') {
  if (['NONE','UNKNOWN'].includes(evidence.status))
    console.error('No computed gate for this revision. Check the SonarQube dashboard after analysis.')
  process.exitCode=1
}
