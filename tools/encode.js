// Local WebCodecs recording. Runs on localhost in Chromium. No audio track is created.
import {Muxer,ArrayBufferTarget} from 'mp4-muxer'
export function recorder(canvas,fps=60,bitrate=11400000){
 const {width,height}=canvas
 const mux=new Muxer({target:new ArrayBufferTarget(),video:{codec:'avc',width,height,frameRate:fps},fastStart:'in-memory'})
 let error,n=0
 const encoder=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>error=e.message})
 encoder.configure({codec:'avc1.4d002a',width,height,framerate:fps,bitrate,hardwareAcceleration:'prefer-software',latencyMode:'realtime'})
 return {async next(key=false){
 const frame=new VideoFrame(canvas,{timestamp:Math.round(n*1e6/fps),duration:Math.round(1e6/fps)})
 encoder.encode(frame,{keyFrame:key||!(n%(fps*2))});frame.close();n++
 if(encoder.encodeQueueSize>7)await encoder.flush()
 if(error)throw Error(error)
 },get count(){return n},async finish(){
 await encoder.flush();encoder.close()
 if(error)throw Error(error)
 mux.finalize()
 const bytes=new Uint8Array(mux.target.buffer)
 for(let i=0;i<bytes.length;i+=49152)await window.appendLocal(btoa(String.fromCharCode(...bytes.subarray(i,i+49152))))
 return {width,height,fps,n,seconds:n/fps,bytes:bytes.length}
 }}
}
