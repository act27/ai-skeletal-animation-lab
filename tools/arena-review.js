import {gameTask,sheet} from './games.js'
const tag=process.argv[2]||'当前'
await gameTask('arena',async p=>{
 await p.evaluate(()=>{arena.seek(39,{routine:'三段压制'})})
 await p.screenshot({path:'实验/训练场-'+tag+'.jpg',quality:95})
 let shots=['jab','cross','hook','kick','rise','burst','flash','slip']
 const frames=[[8,17,20,34],[12,23,26,40],[16,30,38,57],[18,34,46,66],[16,30,47,76],[19,39,68,91],[10,25,39,58],[8,18,29,44]]
 await p.evaluate(()=>{arena.setEffects(false)})
 for(let j=0;j<2;j++){
 let times=shots.slice(j*4,j*4+4).flatMap((id,i)=>frames[i+j*4].map(n=>[n,{stop:false,schedule:[{tick:0,id}]},'侧面',id]))
 await sheet(p,'arena',times,'训练场-'+tag+'分镜'+j)
 }
})
