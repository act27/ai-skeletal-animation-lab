import {existsSync} from 'node:fs'
import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'
export async function serve(port=0){
 const optional=existsSync('src/airframe.local.js')
 const actors=['Ranger','Interceptor','NovaGrip','NovaPro','Nova'].filter(
  name=>(optional||name.startsWith('Nova'))&&existsSync('assets/'+name+'.glb')
 )
 await build({define:{__LAB_ACTORS__:JSON.stringify(actors)},entryPoints:['src/app.js','src/traverse.js','src/arena.js','src/motion-study.js','src/live.js'].filter(x=>existsSync(x)),bundle:true,outdir:'dist',format:'esm'})
 const server=http.createServer(async(req,res)=>{
 try{
 let path=new URL(req.url,'http://127.0.0.1').pathname.slice(1)||'index.html'
 if(!/^((index|traverse|arena|motion|live)\.html|(deck|motion|live)\.css|dist\/(app|arena|traverse|motion-study|live)\.js|assets\/motion\/((catalog|locomotion|sole)\.json|locomotion\.bin|(gray|sweater|explorer)\.glb)|assets\/(Ranger|Interceptor|Nova|NovaPro|NovaGrip|Harbor)\.glb|\.local\/studio\/(accad|shoes|check2|review|dense|dense2)\/[mpf]-[A-G][0-9]{1,3}-[ABC]-(raw|level|planted|full|fixed|points|anchored|control)\.json|\.local\/studio\/drive\/(man-in-t-shirt|woman-in-sweater|jungle-explorer)-(lab_(walk|run|fast)|m_(walk_neutral|run_neutral|run_fast_01))\.json|\.local\/resources\/rigs\/grab\/(man-in-t-shirt|woman-in-sweater|jungle-explorer)-(rigged\.glb|sole\.json)|\.local\/pose\.task|node_modules\/@mediapipe\/tasks-vision\/(wasm\/[a-z_]+\.(wasm|js)|vision_bundle.mjs))$/.test(path))throw Error()
 if(path.startsWith('.local/') && process.env.LAB_RESEARCH!=='1')throw Error()
 if(/^assets\/(Ranger|Interceptor)\.glb$/.test(path) && !actors.includes(path.slice(7,-4)))throw Error()
 const data=await readFile(path)
 res.setHeader('Content-Security-Policy',"default-src 'self'; media-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' blob:; img-src 'self' blob: data:; frame-ancestors 'none'")
 res.setHeader('Content-Type',path.endsWith('css')?'text/css':path.endsWith('js')?'text/javascript':path.endsWith('wasm')?'application/wasm':path.endsWith('html')?'text/html; charset=utf-8':'application/octet-stream')
 res.end(data)
 }catch{res.writeHead(404).end()}
 })
 return new Promise(resolve=>server.listen(port,'127.0.0.1',()=>{console.log('http://127.0.0.1:'+server.address().port);resolve(server)}))
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await serve(+(process.env.PORT||4173))
