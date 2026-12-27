"""Fit four flexion chains to a straight tool. Units mm and degrees.

A rigid cylinder runs at a slight diagonal through the palm. A soft prior
on MP/PIP/DIP angles and a hard penalty for clipping complement the desired
contact. These are design targets, not estimated subject measurements.
"""
from pathlib import Path
import numpy as np, json
from scipy.optimize import least_squares
folder=Path(__file__).resolve().parents[1]
output=folder/'src/data/grasp.json'
fingers=np.array([[.7,87,31,42,24,20.5,10.7],[0,91,10.5,46,27,21.5,11],[.5,88,-10.5,43,25,21,10.4],[3,80,-30,34,20,18,9.4]])
# atan of the line through the fist. Positive inclination flexes the wrist towards the thumb.
def fk(j,a):
 x,y,z,*rest=fingers[j];d=np.deg2rad(np.cumsum(a))
 return np.array([x,y])+np.concatenate([np.zeros((1,2)),np.cumsum(np.column_stack([np.sin(d),np.cos(d)])*np.array(rest[:3])[:,None],axis=0)])
def errors(j,a,grip,r):
 x,y,t=grip
 w=fingers[j,2]
 p=fk(j,a)
 # Orthogonal projection to the plane normal to the tool.
 p[:,0]-=x
 p[:,1]=(p[:,1]-y)*np.cos(t)-np.sin(t)*w
 delta=np.diff(p,axis=0)
 b=np.clip(-np.sum(p[:-1]*delta,axis=1)/np.sum(delta**2,axis=1),.12,.90)
 close=p[:-1]+b[:,None]*delta
 return np.linalg.norm(close,axis=1)-r-fingers[j,6]*np.array([1,.924,.852])
def solve(r,tilt=None):
 priors=np.array([[51,76,42],[58,76,47],[59,78,45],[49,64,49]])+(19-r)*np.array([1.1,1.5,.62])
 def cost(q):
  grip=q[:3]
  # A padded palm occupies about 18 mm of the radial clearance.
  u=[(grip[0]-18-r)/1.5,(grip[1]-69)/5,(grip[2]-.155)/.091]
  for j,a in enumerate(q[3:].reshape(-1,3)):
   d=errors(j,a,grip,r)+.36
   u.extend(np.minimum(d,0)*3.9)
   u.extend(d*np.array([.52,.9,.95]))
   u.extend((a-priors[j])/np.array([14,17,15]))
  return u
 low=[r+15,52,.031]+[11,18,12]*4
 high=[r+27,91,.345]+[87,112,74]*4
 if tilt!=None:low[2]=tilt-.00001;high[2]=tilt+.00001
 q=least_squares(cost,np.r_[[r+18,69,tilt or .155],priors.ravel()],bounds=(low,high),xtol=1e-11,gtol=1e-11)
 grip=q.x[:3];pose=q.x[3:].reshape(-1,3)
 gaps=np.array([errors(j,a,grip,r) for j,a in enumerate(pose)])
 return {'radius':r,'wrist':grip.round(6).tolist(),'angles':pose.round(4).tolist(),'cylinderGap':gaps.round(5).tolist(),'cost':q.cost}
f={'units':'mm-deg','tilt':'radians','digits':fingers.tolist(),'fits':{str(k):solve(k) for k in [13,16,19,23,27,31]}}
f['climb']=solve(19,.563)
output.write_text(json.dumps(f,ensure_ascii=False,indent=2))
print(json.dumps(f['fits']['19']))
