export const identities={Ranger:'游侠',Interceptor:'截击',Nova:'人形原版',NovaPro:'人形分掌',NovaGrip:'人形指节'}
export const baseNames=['胸髋联动','独立胸腔','固定支撑','限制步幅','绕脊柱扭转','保护行程','双轴避让','校正步幅','对侧驱动']
const anatomy=['短跑拟合一','短跑拟合二','躯干起伏','前掌滚动']
export const gear=['长腾空','均衡步','高步频']
export function title(name,n){
 if(n<9)return baseNames[n]
 if(name.startsWith('Nova'))return anatomy[n-9]||'前掌滚动'
 return ['滚动接地','大腿驱动','提早回收','前摆回扒','连续回收','压身摆臂','低身推进','折肘推进'][Math.floor((n-9)/3)]+' · '+gear[n%3]
}
export function models(name){
 const human=name.startsWith('Nova')
 return Object.keys(identities).filter(k=>k!==name&&k.startsWith('Nova')===human)
}
export function family(name){return name.startsWith('Nova')?'human':'armor'}
export function choices(name){
 return name.startsWith('Nova')?[12,11,10,9,8]:Array.from({length:25},(_,i)=>32-i)
}
export function target(name,req={}){
 const human=family(name)==='human'
 if(req.version!=null){
 if(!choices(name).includes(req.version))throw Error('该角色没有此冲刺版本')
 return req.version
 }
 if(req.gear!=null){
 if(human)throw Error('推进档位只用于机甲，运动员可选前掌滚动')
 return 30+req.gear
 }
 return human?12:32
}
