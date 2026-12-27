import {gameTask,sheet} from './games.js'
const tag=process.argv[2]||'当前'
const config={}
await gameTask('traverse',async p=>{
 await p.evaluate(()=>traverse.seek(836,{}))
 await p.screenshot({path:'实验/越障-'+tag+'.jpg',quality:94})
 const list=[
 [11,37,63,89,114,133,149,169,182,196,211,237],
 [315,331,347,372,414,456,482,509,526,544,562,578],
 [720,755,787,806,846,868,898,930,946,957,982,1050]]
 for(let [i,frames] of list.entries()){
 let times=frames.map(n=>[n,config,'侧面','f'+n])
 await sheet(p,'traverse',times,'越障-'+tag+'分镜'+i,{cols:4,w:348,h:243})
 }
 await sheet(p,'traverse',[144,155,166,189,379,482,528,562,782,839,915,959].map(n=>[n,config,'斜前','f'+n]),'越障-'+tag+'斜前',{cols:4,w:348,h:243})
},{profile:'coast'})
