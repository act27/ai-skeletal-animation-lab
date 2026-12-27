// A constrained instruction language. Refuse unparsed fragments rather than silently dropping a beat.
import {parse,presets} from './sequence.js'
const names={'游侠':'Ranger','游侠型':'Ranger','截击':'Interceptor','截击型':'Interceptor','人形':'Nova','运动员':'Nova','nova':'Nova','指节版':'NovaGrip','分掌版':'NovaPro','原版人形':'Nova','运动员指节版':'NovaGrip'}
const views={侧视:'侧面',侧面:'侧面',背面:'背面',后视:'背面',跟拍:'跟拍',斜前:'斜前'}
const playback={原速:'1',半速:'.5','四分之一速':'.25',慢放:'.25'}
export function compile(value){
 const options={},tokens=[]
 let normalized=value.toLowerCase().trim()
 .replace(/(先|接着|随后|接下来|最后|立刻|马上|然后)/g,'，')
 .replace(/(低身|低位|贴地|压低身体|快速|全力)(全速冲刺|冲刺)/g,'冲刺')
 .replace(/(\d+)毫秒/g,(_,m)=>String(Number(m)/1000)+'秒')
 .replace(/半秒/g,'0.5秒').replace(/一秒/g,'1秒').replace(/两秒/g,'2秒')
 for(let word of normalized.split(/[，,。→、\s]+/).filter(Boolean)){
 if(names[word])options.name=names[word]
 else if(['同相位','同一步态相位','按相位'].includes(word))options.sync='phase'
 else if(['同一时刻','同时间','按时间'].includes(word))options.sync='time'
 else if(['长腾空','均衡步','高步频'].includes(word))options.gear=['长腾空','均衡步','高步频'].indexOf(word)
 else if(/^v\d+$/.test(word))options.version=+word.slice(1)
 else if(/^对照v\d+$/.test(word))options.base=+word.slice(3)
 else if(word==='前掌滚动')options.version=12
 else if(views[word])options.view=views[word]
 else if(playback[word])options.rate=playback[word]
 else if(word==='单画面'||word==='只看新版')options.base=-1
 else if(word==='对照')options.base=0
 else tokens.push(word)
 }
 if((options.gear!=null||options.version!=null||options.sync)&&!(tokens.length===1&&['冲刺','全速冲刺','冲'].includes(tokens[0])))throw Error('步态版本与相位选项需要单独指定冲刺')
 if(tokens.length===1){
 let key=tokens[0]
 if(key==='起飞'||key==='点火')return {...options,view:options.view||'跟拍',mode:'点火',duration:3}
 if(presets[key])return {...options,mode:key,duration:3,actions:parse(presets[key])}
 if(!/\d/.test(key)){
 let act=parse(key)[0].name
 if(['冲刺','慢走','跑步'].includes(act))return {...options,mode:act,duration:3}
 }}
 let actions=parse(tokens.join('，'))
 const last=tokens.at(-1).match(/(\d*\.?\d+)秒?$/)
 const duration=Math.max(.6,actions.at(-1).at+(last?+last[1]:1))
 return {...options,mode:'自编',actions,duration}
}
