import {serve} from './server.js'
import {spawn} from 'node:child_process'
const server=await serve(0)
const url='http://127.0.0.1:'+server.address().port+(process.argv.includes('--live')?'/live.html':'/motion.html')
console.log('打开 '+url+'，关闭这个终端窗口或按 Control + C 即可停止。')
if(process.platform==='darwin'&&!process.argv.includes('--no-browser'))spawn('open',[url],{stdio:'ignore'}).on('error',()=>console.log('请在浏览器打开上方链接。'))
