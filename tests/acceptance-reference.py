#!/usr/bin/env python3
"""Independent deterministic conic, CW, and celestial/secular references.
No production JavaScript is imported. Domains and limits are declared in docs/VERIFICATION.md.
"""
import json, math, sys
from pathlib import Path
import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.linalg import expm
from scipy.spatial.transform import Rotation
from scipy.special import ellipk
import mpmath as mp

OUT = Path(__file__).with_name('acceptance-reference.json')
TAU=2*math.pi
SEED=183074

def build():
    rng=np.random.default_rng(SEED)
    data={'seed':SEED,'conics':[],'cw':[],'geometry':[],'radial':[]}
    for name,mu,J2,omega in [('otc',398600.44,.00108263,7.2921e-5),('wgs84',398600.4418,.00108262668,7.292115e-5)]:
        for j in range(72):
            e=[0,1e-12,1e-10,1e-9,.3,.85,.999999,1,1+1e-8,1.5,2.5,.03][j%12]
            i=[0,math.pi,1e-12,1e-10,math.pi-1e-10,rng.uniform(0,math.pi)][(j//2)%6]
            rp=rng.uniform(6900,30000);p=rp*(1+e);O,w=rng.uniform(-math.pi,math.pi,2);nu=rng.uniform(-1.2,1.2)
            Q=Rotation.from_euler('ZXZ',[O,i,w]);R=p/(1+e*math.cos(nu));h=math.sqrt(mu*p)
            er=np.array([math.cos(nu),math.sin(nu),0]);et=np.array([-er[1],er[0],0]);r=Q.apply(R*er);v=Q.apply(mu/h*e*math.sin(nu)*er+h/R*et)
            t=float(rng.uniform(-1800,1800)); y0=np.r_[r,v]
            def f(_,y):return np.r_[y[3:],-mu*y[:3]/np.linalg.norm(y[:3])**3]
            a=solve_ivp(f,[0,t],y0,method='DOP853',rtol=1e-13,atol=1e-13,max_step=30)
            b=solve_ivp(f,[0,t],y0,method='DOP853',rtol=2.5e-14,atol=1e-14,max_step=10)
            assert a.success and b.success and np.min(np.linalg.norm(b.y[:3],axis=0))>6378.137
            data['conics'].append(dict(profile=name,el=dict(p=p,e=e,i=i,raan=O,argp=w,nu=nu),r=r.tolist(),v=v.tolist(),dt=t,expected=b.y[:,-1].tolist(),referencePositionDifference=float(np.linalg.norm(a.y[:3,-1]-b.y[:3,-1])),referenceVelocityDifference=float(np.linalg.norm(a.y[3:,-1]-b.y[3:,-1]))))
        for v in [-12.,-5.,0.,5.,math.sqrt(2*mu/9000),12.]:
            for t in [-60.,60.]:
                y0=[9000.,0,0,v,0,0];a=solve_ivp(f,[0,t],y0,method='DOP853',rtol=2.5e-14,atol=1e-14,max_step=1);assert a.success and min(a.y[0])>6378.137
                data['radial'].append(dict(profile=name,r=y0[:3],v=y0[3:],dt=t,expected=a.y[:,-1].tolist()))
        for j in range(160):
            n=math.sqrt(mu/rng.uniform(6700,45000)**3); q=([0,1e-9,1e-6,1e-3,math.pi,TAU,-TAU][j%7] if j<35 else rng.uniform(-TAU,TAU));t=q/n
            A=np.zeros((6,6));A[:3,3:]=np.eye(3);A[3,0]=3*n*n;A[3,4]=2*n;A[4,3]=-2*n;A[5,2]=-n*n
            x=np.r_[rng.uniform(-10,10,3),rng.uniform(-.003,.003,3)];expected=expm(A*t)@x
            data['cw'].append(dict(profile=name,n=n,t=t,state=x.tolist(),expected=expected.tolist()))
        for j in range(96):
            a=float(rng.uniform(7000,50000)); e=float(rng.uniform(0,1-6600/a));i=float(rng.uniform(0,math.pi));u=float(rng.uniform(-TAU,TAU));t=float(rng.uniform(-86400*365,86400*365));theta0=float(rng.uniform(-TAU,TAU));r=rng.normal(size=3)*a;ms=946728000000.+t*1000
            with mp.workdps(60):
                theta=float(mp.fmod(mp.mpf(theta0)+mp.mpf(omega)*mp.mpf(t),2*mp.pi))
                d=mp.mpf(ms)/86400000-mp.mpf('10957.5');c=d/36525;gmst=float(mp.fmod((mp.mpf('280.46061837')+mp.mpf('360.98564736629')*d+mp.mpf('.000387933')*c*c-c*c*c/38710000)*mp.pi/180,2*mp.pi))
            unit=r/np.linalg.norm(r);rf=Rotation.from_rotvec([0,0,-theta]).apply(unit);geo=Rotation.from_rotvec([0,0,-u]).apply([math.cos(u),math.sin(u)*math.cos(i),math.sin(u)*math.sin(i)])
            n=math.sqrt(mu/a**3);factor=J2*n*(6378.137/(a*(1-e*e)))**2
            # Reference is the same averaged first-order model, not actual osculating rates.
            rates=[-3/2*factor*math.cos(i),3/4*factor*(5*math.cos(i)**2-1)]
            m=float(rng.uniform(0,.999));data['geometry'].append(dict(profile=name,a=a,e=e,i=i,u=u,t=t,theta0=theta0,epoch=ms,r=r.tolist(),theta=theta,gmst=gmst,ground=[math.atan2(rf[2],np.hypot(*rf[:2])),math.atan2(rf[1],rf[0])],inclined=[math.atan2(geo[2],np.hypot(*geo[:2])),math.atan2(geo[1],geo[0])],rates=rates,m=m,ellipticK=float(ellipk(m))))
    return data

if __name__=='__main__':
    data=build()
    if '--check' in sys.argv:
        def check(a,b):
            if isinstance(a,dict):
                assert a.keys()==b.keys()
                for k in a:check(a[k],b[k])
            elif isinstance(a,list):
                assert len(a)==len(b)
                for x,y in zip(a,b):check(x,y)
            elif isinstance(a,(float,int)):assert math.isclose(a,b,rel_tol=1e-11,abs_tol=1e-10),(a,b)
            else:assert a==b
        check(json.loads(OUT.read_text()),data);print('Independent numerical acceptance reference reproduction passed')
    else:OUT.write_text(json.dumps(data,indent=2)+'\n')
    print('SciPy',scipy.__version__, 'NumPy',np.__version__,'mpmath',mp.__version__,{k:len(v) for k,v in data.items() if isinstance(v,list)})
