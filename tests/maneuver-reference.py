#!/usr/bin/env python3
"""Independent maneuver fixtures: NumPy, SciPy, no JavaScript imports."""
import argparse,json
from pathlib import Path
import numpy as np
from scipy.integrate import solve_ivp
from scipy.linalg import expm
from scipy.spatial.transform import Rotation
from reference import PROFILES,check
OUT=Path(__file__).with_name('maneuver-reference.json')
def elements(r,v,mu):
    h=np.cross(r,v); H=np.linalg.norm(h); R=np.linalg.norm(r); E=np.dot(v,v)/2-mu/R
    ev=((np.dot(v,v)-mu/R)*r-np.dot(r,v)*v)/mu;e=np.linalg.norm(ev);N=np.cross([0,0,1],h)
    def angle(a,b):return np.arctan2(np.dot(np.cross(a,b),h/H),np.dot(a,b))
    return np.array([H**2/mu,-mu/(2*E),e,np.arccos(h[2]/H),np.arctan2(N[1],N[0]),angle(N,ev),angle(ev,r)])
def integrate(r,v,t,mu):
    if t==0:return np.r_[r,v]
    sol=solve_ivp(lambda t,y:np.r_[y[3:],-mu*y[:3]/np.linalg.norm(y[:3])**3],[0,t],np.r_[r,v],method='DOP853',rtol=2.5e-14,atol=1e-13)
    assert sol.success;return sol.y[:,-1]
def gen():
    impulses=[];transfers=[];cw=[];rng=np.random.default_rng(912)
    for profile,c in PROFILES.items():
        mu=c['mu']
        for e in [.15,.65,1.3]:
            for i in [.4,2.1]:
                p=10000.;nu=.7;Q=Rotation.from_euler('ZXZ',[.5,i,.8]).as_matrix();r=Q@(p/(1+e*np.cos(nu))*np.array([np.cos(nu),np.sin(nu),0]));v=Q@(np.sqrt(mu/p)*np.array([-np.sin(nu),e+np.cos(nu),0]));er=r/np.linalg.norm(r);ec=np.cross(r,v);ec/=np.linalg.norm(ec);B=np.array([er,np.cross(ec,er),ec]);dv=rng.normal(size=3)*.1
                vp=v+B.T@dv;el=elements(r,vp,mu);eps=1e-5;d=(elements(r,v+eps*(B.T@dv),mu)-elements(r,v-eps*(B.T@dv),mu))/(2*eps)
                impulses.append(dict(profile=profile,r=r.tolist(),v=v.tolist(),dv=dv.tolist(),vAfter=vp.tolist(),elements=el.tolist(),gauss=d.tolist()))
        for r1,r2,theta,loc in [(7000,14000,0,'arrival'),(14000,7000,.4,'departure'),(7000,42000,.7,'arrival'),(12000,7000,.7,'arrival'),(7000,7000,1.2,'departure')]:
            a=(r1+r2)/2;t=np.pi*np.sqrt(a**3/mu);v1=np.sqrt(mu/r1);v2=np.sqrt(mu/r2);h=np.sqrt(mu*2*r1*r2/(r1+r2));vt1=h/r1;vt2=h/r2;et=np.array([0.,1.,0.]);e2=np.array([0.,np.cos(theta),np.sin(theta)]);it=e2 if loc=='departure' else et;d1=vt1*it-v1*et;d2=vt2*it-v2*e2;end=integrate([r1,0,0],v1*et+d1,t,mu);end[3:]+=d2
            transfers.append(dict(profile=profile,r1=r1,r2=r2,theta=theta,location=loc,time=t,dv1=d1.tolist(),dv2=d2.tolist(),end=end.tolist()))
        n=np.sqrt(mu/7000**3);A=np.zeros((6,6));A[:3,3:]=np.eye(3);A[3,0]=3*n*n;A[3,4]=2*n;A[4,3]=-2*n;A[5,2]=-n*n
        for k in range(6):
            s=np.r_[rng.normal(size=3)*2,rng.normal(size=3)*.001];dest=rng.normal(size=3)*2;t=300+200*k;P=expm(A*t);v=np.linalg.solve(P[:3,3:],dest-P[:3,:3]@s[:3]);end=P@np.r_[s[:3],v];cw.append(dict(profile=profile,n=n,s=s.tolist(),dest=dest.tolist(),t=t,departureDv=(v-s[3:]).tolist(),arrivalDv=(-end[3:]).tolist(),end=end.tolist()))
    return dict(impulses=impulses,transfers=transfers,cw=cw)
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--check',action='store_true');args=ap.parse_args();x=gen()
    if args.check:check(json.loads(OUT.read_text()),x);print('Maneuver reference fixtures reproduced.')
    else:OUT.write_text(json.dumps(x,indent=2,allow_nan=False)+'\n');print('Generated maneuver fixtures.')
