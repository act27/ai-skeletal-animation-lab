/** 直接读 Daniel Holden 公开的 database_save_matching_features 格式，末尾附带本项目的轨迹与脚接触。
 * 使用逐行距离作独立核对。默认权重来自原版 C++。允许第二轮加入支撑、接触与动作类别条件。 */
const {fround:f}=Math
export function motionIndex(meta,arrayBuffer){
 let bytes=0
 const take=(typed,n)=>{const a=new typed(arrayBuffer,bytes,n);bytes+=a.byteLength;return a}
 const [n,d]=take(Int32Array,2)
 if(meta.schema!==1||n!==meta.n||d!==27)throw Error('动作库版本不符')
 const matrix=take(Float32Array,n*d)
 if(take(Int32Array,1)[0]!==d)throw Error('偏移列数不符')
 const offset=take(Float32Array,d)
 if(take(Int32Array,1)[0]!==d)throw Error('标准差列数不符')
 const scale=take(Float32Array,d),root=take(Float32Array,n*4),contact=take(Uint8Array,n)
 if(bytes!==arrayBuffer.byteLength)throw Error('特征库长度不符')
 const ranges=meta.ranges,pieces=new Uint16Array(n)
 const byName={}
 ranges.forEach((r,i)=>{pieces.fill(i,r.start,r.end);byName[r.label]=r})
 const at=i=>ranges[pieces[i]]
 const query=i=>Float32Array.from({length:d},(_,k)=>matrix[i*d+k]*scale[k]+offset[k])
 function seek(x,{current=-1,tail=20,skip=20,penalty=0,eligible=null,extra=null,weights=null}={}){
  const vector=Float32Array.from(x,(a,k)=>f(a-offset[k])/scale[k])
  if(vector.length!==d||!vector.every(Number.isFinite))throw Error('查询特征异常')
  let best=-1,bound=Infinity
  const compare=(i,cost)=>{
   const base=i*d
   if(extra)cost+=extra(i)
   if(cost>=bound)return
   if(weights){
    for(let k=0;k<d;k++){
     const delta=vector[k]-matrix[base+k];cost+=weights[k]*delta*delta
     if(cost>=bound)return
    }
   }else{
    for(let k=0;k<d;k++){
     const delta=f(vector[k]-matrix[base+k])
     cost=f(cost+f(delta*delta));if(cost>=bound)return
    }
   }
   if(cost<bound){bound=cost;best=i}
  }
  if(current>=0)compare(current,0)
  for(let r of ranges){
   if(eligible&&!eligible(r))continue
   for(let i=r.start;i<r.end-tail;i++){
    if(current>=0&&Math.abs(i-current)<skip)continue
    compare(i,penalty)
   }
  }
  return {index:best,cost:bound,clip:best<0?null:at(best).label}
 }
 return {n,d,meta,root,contact,ranges,byName,at,pieces,query,seek,scale,offset,matrix,hz:meta.frequency}
}
