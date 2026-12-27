import fs from 'node:fs'
import * as T from 'three'
import {rig} from '../src/motion.js'
export async function athlete(filename=process.env.ACTOR_PATH||'assets/NovaGrip.glb'){
 const data=fs.readFileSync(filename)
 const r=await rig('Nova',data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))
 r.actor=new T.Group();r.actor.add(r.display);return r
}
