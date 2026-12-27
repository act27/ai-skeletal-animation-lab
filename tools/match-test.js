import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {motionIndex} from '../src/core/match-index.js'
import assert from 'node:assert/strict'
export function readIndex(){
 let root='assets/motion/locomotion'
 return motionIndex(JSON.parse(fs.readFileSync(root+'.json')),Uint8Array.from(fs.readFileSync(root+'.bin')).buffer)
}
if(process.argv[1]?.endsWith('/match-test.js')){
const db=readIndex(),root='.local/studio/mm/'
let seed=7213
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
let examples=[]
for(let i=0;i<420;i++){
 const a=Math.floor(db.n*rand()),b=Math.floor(db.n*rand())
 const source=db.query(a),target=db.query(b)
 const q=source.map((x,k)=>i%7===0?x:(k<15?x:target[k])+(.2*rand()-.1)*db.scale[k])
 const opts={current:i%3?a:-1,tail:i%5?20:8,skip:i%2?20:13,penalty:i%4?0:Math.fround(.22)}
 examples.push({a,b,q,opts})
}
fs.writeFileSync(root+'probe.txt',examples.map(({q,opts:o})=>[o.current,o.tail,o.skip,o.penalty,...q].join(' ')).join('\n')+'\n')
execFileSync(root+'holden',[root+'accad.bin',root+'test.features',root+'probe.txt',root+'expected.txt'],{stdio:'inherit'})
const result=fs.readFileSync(root+'expected.txt','utf8').trim().split('\n').map(row=>row.split(' ').map(Number))
assert.equal(result.length,examples.length)
const diff=[],times=[]
let worst=0,changed=0,swap=0,loss=0,air=0,naive=0
for(let [i,{a,b,q,opts}]of examples.entries()){
 const begin=performance.now()
 const {index,cost}=db.seek(q,opts)
 times.push(performance.now()-begin)
 const [native,v]=result[i]
 if(index!==native)diff.push({i,a,b,index,native,cost,v})
 worst=Math.max(worst,Math.abs(v-cost))
 if(index!==a){
  changed++
  const u=db.contact[a],p=db.contact[index]
  if(u&&p&&!(u&p))swap++
  if(u&&!p)loss++
  if(!u&&p)air++
  if(db.at(a).label!==db.at(index).label)naive++
 }
}
times.sort((a,b)=>a-b)
const report={source:db.meta.reference,n:db.n,d:db.d,ranges:db.ranges.length,samples:examples.length,seed:7213,changed,crossClip:naive,oppositeContact:swap,dropContact:loss,airToContact:air,agree:examples.length-diff.length,maxAbsCostDelta:worst,mismatch:diff.slice(0,12),ms:[times[210],times[399],times[419]],note:'Mixed foot and trajectory queries with deterministic perturbations for implementation parity. No blending yet. Contact conflicts are observations in a stress set, not gameplay error rate.'}
console.log(JSON.stringify(report).slice(0,570))
fs.writeFileSync('实验/动作匹配-C++查询复核.json',JSON.stringify(report,null,2))
assert(diff.length===0)
}
