#!/usr/bin/env python3
"""Independent long-arc references: high precision Kepler and SciPy DOP853 J2."""
import json, math, sys
from pathlib import Path
import mpmath as mp
import numpy as np
from scipy.integrate import solve_ivp
import scipy
mp.mp.dps=65
out={'provenance':{'mpmath':mp.__version__,'scipy':scipy.__version__,'digits':mp.mp.dps},'elliptic':[],'j2':[]}
for name,mu,j2 in [('otc',398600.44,.00108263),('wgs84',398600.4418,.00108262668)]:
 for label,r0,v0 in [('circular',7000.,math.sqrt(mu/7000.)),('eccentric',7500.,math.sqrt(mu*(2/7500.-1/10000.))),('high-e',6916.,math.sqrt(mu*(2/6916.-1/26600.)))]:
  r,v,m=map(mp.mpf,(r0,v0,mu));a=1/(2/r-v*v/m);e=1-r/a;n=mp.sqrt(m/a**3);P=float(2*mp.pi/n)
  for rev in [1,10,100,1000]:
   t=float(rev*P);M=mp.fmod(n*mp.mpf(t),2*mp.pi);E=mp.findroot(lambda z:z-e*mp.sin(z)-M,M);den=1-e*mp.cos(E);b=a*mp.sqrt(1-e*e)
   exact=[a*(mp.cos(E)-e),b*mp.sin(E),0,-a*n*mp.sin(E)/den,b*n*mp.cos(E)/den,0]
   out['elliptic'].append(dict(profile=name,label=label,mu=mu,r=[r0,0,0],v=[0,v0,0],period=P,rev=rev,t=t,expected=list(map(float,exact))))
 re=6378.137;initial=[7000.,0.,0.,0.,6.8,3.];t=10*2*math.pi*math.sqrt(7000.**3/mu)
 def rhs(_,y):
  x,yc,z=y[:3];r=np.linalg.norm(y[:3]);q=z*z/r**2;k=1.5*j2*mu*re**2/r**5
  return np.r_[y[3:],-mu*np.array([x,yc,z])/r**3+k*np.array([x*(5*q-1),yc*(5*q-1),z*(5*q-3)])]
 coarse=solve_ivp(rhs,[0,t],initial,method='DOP853',rtol=1e-12,atol=1e-13,max_step=30)
 fine=solve_ivp(rhs,[0,t],initial,method='DOP853',rtol=2.5e-14,atol=1e-14,max_step=10)
 assert coarse.success and fine.success
 out['j2'].append(dict(profile=name,mu=mu,j2=j2,re=re,r=initial[:3],v=initial[3:],t=t,expected=fine.y[:,-1].tolist(),referencePositionDifferenceKm=float(np.linalg.norm(coarse.y[:3,-1]-fine.y[:3,-1])),referenceVelocityDifferenceKmS=float(np.linalg.norm(coarse.y[3:,-1]-fine.y[3:,-1]))))
p=Path(__file__).with_name('audit-reference.json')
if '--check' in sys.argv:
 old=json.loads(p.read_text());assert old['elliptic']==out['elliptic'];assert all(np.allclose(a['expected'],b['expected'],rtol=1e-11,atol=1e-9) for a,b in zip(old['j2'],out['j2']));print('Independent long-arc reference reproduction passed')
else:p.write_text(json.dumps(out,indent=2)+'\n');print(f'{len(out["elliptic"])} analytic and {len(out["j2"])} J2 references')
