// 历史实验的源码留档只包含改动文件。缺的几何量和数学函数由项目内公共模块补足。
import {build} from 'esbuild'
import path from 'node:path'
import {existsSync} from 'node:fs'
export async function historyBundle(entry,folder){
 const dir=path.resolve('实验/留档',folder)
 const legacy={name:'history',setup(b){
 b.onResolve({filter:/^old:/},a=>({path:path.join(dir,a.path.slice(4)+'.js')}))
 b.onResolve({filter:/^\./},a=>{
 if(path.dirname(a.importer)!==dir)return
 const file=path.basename(a.path),local=path.join(dir,file)
 if(existsSync(local))return {path:local}
 for(let k of ['src/core','src/traverse','src']){
 const current=path.resolve(k,file)
 if(existsSync(current))return {path:current}
 }
 throw Error('未找到留档依赖 '+a.path)
 })
 }}
 const {outputFiles}=await build({entryPoints:[entry],write:false,bundle:true,plugins:[legacy],platform:'browser',format:'iife'})
 return outputFiles[0].text
}
