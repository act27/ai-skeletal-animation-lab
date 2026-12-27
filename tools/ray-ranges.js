// Static scenery is merged by material. Preserve triangle order and delegate final
// side/orientation and distance tests to the renderer's original raycast routine.
import {Box3,Vector3,Matrix4,Ray,Raycaster} from 'three'
window.Raycaster=Raycaster
window.testRanges=o=>{
 const geom=o.geometry
 const pos=geom.attributes.position,ix=geom.index
 const count=ix?.count||pos.count
 if(count<480||geom.drawRange.start!==0||geom.drawRange.count<count||Array.isArray(o.material))return
 const buckets=[],p=new Vector3(),r=new Ray(),inv=new Matrix4()
 const oldRange={...geom.drawRange},base=o.raycast
 for(let start=0;start<count;start+=192){
 const box=new Box3(),stop=Math.min(count,start+192)
 for(let j=start;j<stop;j++)box.expandByPoint(p.fromBufferAttribute(pos,ix?ix.getX(j):j))
 box.expandByScalar(1e-7);buckets.push({start,count:stop-start,box})
 }
 const world=new Vector3(),direction=new Vector3()
 o.raycast=function(raycaster,hits){
 inv.copy(this.matrixWorld).invert()
 r.copy(raycaster.ray).applyMatrix4(inv)
 const far=world.copy(raycaster.ray.direction).add(raycaster.ray.origin).applyMatrix4(inv).distanceTo(r.origin)*raycaster.far
 for(let b of buckets){
 if(!b.box.containsPoint(r.origin)&&(!r.intersectBox(b.box,p)||r.origin.distanceToSquared(p)>far*far+1e-7))continue
 geom.setDrawRange(b.start,b.count)
 base.call(this,raycaster,hits)
 }
 geom.setDrawRange(oldRange.start,oldRange.count)
 }
}
