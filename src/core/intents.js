/** 中文受控动作词表。严格解析，一句中有未知动作时不给出看似成功的替换。 */
export const presets=[
 ['转弯未完急停','站立0.5秒，走2.3秒，跑1.9秒，左转0.7秒，急停1.6秒，走1秒，跑0.9秒，停0.35秒，走1.3秒，右转2秒，停2秒'],
 ['跑动接下蹲','站立0.4秒，起跑1.8秒，蹲下3秒，起跑2秒，急停2.5秒'],
 ['连续折返','站立0.2秒，跑2.55秒，右转1.65秒，掉头2.25秒，停2秒'],
 ['侧步与后撤','站立0.25秒，向左侧步1.95秒，向右侧步1.85秒，倒走2.6秒，走2.7秒，停2秒'],
 ['连续改指令','起步1秒，跑0.15秒，急停0.1秒，走0.35秒，跑0.68秒，停0.38秒，跑0.42秒，左转0.76秒，急停2秒']
]
const tokens=[
 ['sideL',['向左侧步','左闪','左跨','向左横移','左侧步']],
 ['sideR',['向右侧步','右闪','右跨','向右横移','右侧步']],
 ['around',['掉头','转身折返','折返','转身','回头跑']],
 ['left',['向左转弯','左转弯','向左转','左转','左拐']],
 ['right',['向右转弯','右转弯','向右转','右转','右拐']],
 ['back',['向后走','往后走','后退','倒走','后撤']],
 ['crouch',['蹲下','下蹲','蹲住','蹲']],
 ['stop',['站立','停下','急刹车','急刹','刹住','刹停','急停','停住','站住','停']],
 ['walk',['向前走','往前走','正常走','自然走','行走','起步','步行','走路','慢走','走']],
 ['run',['开始跑','向前跑','往前跑','加速跑','快跑','起跑','跑步','奔跑','跑']]
]
const defaults={stop:2.15,walk:2.8,run:2.7,around:2.55,left:2.2,right:2.2,back:2.5,crouch:2.96,sideL:2.2,sideR:2.2}
function duration(text){
 const chinese='零一二三四五六七八九十'
 if(text==='半')return .5
 if(text==='两')return 2
 if(chinese.includes(text)&&text.length===1)return chinese.indexOf(text)
 return Number(text)
}
export function compileIntents(text){
 let s=text.normalize('NFKC').replace(/([一二两三四五六七八九十]|\d+)秒半/g,(_,n)=>String(duration(n)+.5)+'秒').replace(/[\s,.，。；;、！!→]+/gu,'|').replace(/接下来|紧接着|接着|然后|再|随后|立即|立刻|马上|先/g,'|')
 s=s.replace(/(\d)\|(\d)/g,'$1.$2')
 let frame=0,events=[]
 while(s){
  s=s.replace(/^[|]+/,'');if(!s)break
  let hit=null
  for(let [cmd,keys]of tokens)for(let name of keys)if(s.startsWith(name)&&(!hit||name.length>hit.name.length))hit={cmd,name}
  if(!hit)throw Error('暂不支持“'+s.split('|')[0].slice(0,12)+'”。请使用列表里的动作。')
  s=s.slice(hit.name.length)
  let m=s.match(/^(?:持续)?(\d+(?:\.\d+)?|[一二两三四五六七八九十半])(?:秒钟|秒|s)/i)
  let seconds=m?duration(m[1]):defaults[hit.cmd]
  if(!(seconds>=.05&&seconds<=60))throw Error('每个动作可持续 0.05 到 60 秒。')
  if(m)s=s.slice(m[0].length)
  let length=Math.round(seconds*60)
  events.push({...hit,frame,length});frame+=length
  if(events.length>100||frame>60*600)throw Error('一轮最多 100 条指令、10 分钟。')
 }
 if(!events.length)throw Error('请填写动作和持续时间。')
 return {events,total:frame}
}
