"""Independent CW reference: matrix exponential and constrained planar endpoint solve.
Generate/check nmc-reference.json without importing production JavaScript.
"""
import argparse,json,math,pathlib
import numpy as np
from scipy.linalg import expm
from scipy.integrate import solve_ivp
from scipy.spatial.transform import Rotation
OUT=pathlib.Path(__file__).with_suffix('.json')
def data():
    out={'burns':[],'hops':[],'planes':[],'nonlinear':[]}
    for profile,mu in [('otc',398600.44),('wgs84',398600.4418)]:
        # Profile values are independently recorded in original constants files.
        n=math.sqrt(mu/7000**3)
        A=np.zeros((6,6));A[:3,3:]=np.eye(3);A[3,0]=3*n*n;A[3,4]=2*n;A[4,3]=-2*n;A[5,2]=-n*n
        s=np.array([-5.,1.,0.4,0.,10*n,0.7*n]);period=2*math.pi/n
        for axis in range(3):
            for quadrant in range(4):
                t=period*quadrant/4;dv=np.zeros(3);dv[axis]=(-1 if quadrant%2 else 1)*.001
                pre=expm(A*t)@s;post=pre.copy();post[3:]+=dv
                end=expm(A*period)@post;unburned=expm(A*period)@pre
                out['burns'].append(dict(profile=profile,n=n,s=s.tolist(),t=t,dv=dv.tolist(),pre=pre.tolist(),post=post.tolist(),end=end.tolist(),unburned=unburned.tolist()))
        for axis in range(2):
            for fraction in [.25,.5,.75]:
                for sign in [-1,1]:
                    s=np.array([0.,0.,0.,.0003,-.0004,.0001]);s[axis]=sign*5;dest=np.zeros(3);dest[axis]=-sign*3
                    t=period*fraction;P=expm(A*t)
                    v=np.zeros(3);v[:2]=np.linalg.solve(P[:2,3:5],dest[:2]-P[:2,:3]@s[:3]);depart=np.r_[s[:3],v];end=P@depart
                    out['hops'].append(dict(profile=profile,n=n,axis='R' if axis==0 else 'I',s=s.tolist(),dest=dest.tolist(),t=t,dv1=(v-s[3:]).tolist(),dv2=(-end[3:]).tolist(),end=end.tolist()))
        for i1,i2,O1,O2 in [(0,.02,0,.1),(.7,.71,.4,.42),(math.pi,math.pi-.02,.7,.9)]:
            normal=lambda i,O:Rotation.from_euler('ZX',[O,i]).apply([0,0,1])
            h1,h2=normal(i1,O1),normal(i2,O2);theta=math.atan2(np.linalg.norm(np.cross(h1,h2)),np.dot(h1,h2))
            out['planes'].append(dict(profile=profile,target=dict(a=7000,e=0,i=i1,raan=O1,argp=.3,nu=.5),chase=dict(a=7012,e=.001,i=i2,raan=O2,argp=.2,nu=.6),theta=theta,zmax=7012*theta))
        # Independently integrate target and chase with central gravity + J2.
        # Derive the RIC basis derivative directly from position and angular momentum.
        J2=1.08263e-3 if profile=='otc' else 1.08262668e-3
        def acceleration(r):
            R=np.linalg.norm(r);x,y,z=r;f=1.5*J2*mu*6378.137**2/R**5;q=5*(z/R)**2
            return -mu*r/R**3+f*np.array([x*(q-1),y*(q-1),z*(q-3)])
        def integrate(s,dt):
            if dt==0:return s.copy()
            sol=solve_ivp(lambda t,y:np.r_[y[3:],acceleration(y[:3])],(0,dt),s,method='DOP853',rtol=2.5e-14,atol=1e-13)
            assert sol.success;return sol.y[:,-1]
        def basis(s):
            r,v=s[:3],s[3:];R=np.linalg.norm(r);er=r/R;h=np.cross(r,v);H=np.linalg.norm(h);ec=h/H;ei=np.cross(ec,er)
            erdot=(v-er*np.dot(er,v))/R;hdot=np.cross(r,acceleration(r));ecdot=(hdot-ec*np.dot(ec,hdot))/H;eidot=np.cross(ecdot,er)+np.cross(ec,erdot)
            return np.array([er,ei,ec]),np.array([erdot,eidot,ecdot])
        def relative(t,c):
            Q,Qd=basis(t);dr=c[:3]-t[:3];dv=c[3:]-t[3:];return np.r_[Q@dr,Q@dv+Qd@dr]
        target=np.array([7000,0,0,0,n*7000*math.cos(.6),n*7000*math.sin(.6)])
        chase=target+np.array([.02,-.015,.01,.00001,-.00003,.00002]);tb=400.;dv=np.array([.001,-.002,.003]);T=integrate(target,tb);S=integrate(chase,tb);Q,_=basis(T);post=S.copy();post[3:]+=Q.T@dv
        times=[400.,700.,1000.];before=[];after=[];inertial=[]
        for t in times:
            tt=integrate(target,t);cc=integrate(chase,t);pp=integrate(post,t-tb)
            before.append(relative(tt,cc).tolist());after.append(relative(tt,pp).tolist());inertial.append(pp.tolist())
        out['nonlinear'].append(dict(profile=profile,target=target.tolist(),chase=chase.tolist(),time=tb,dv=dv.tolist(),times=times,before=before,after=after,inertial=inertial))
    return out
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args();d=data()
    if args.check:
        old=json.loads(OUT.read_text())
        def check(a,b):
            if isinstance(a,dict):
                assert a.keys()==b.keys()
                for k in a:check(a[k],b[k])
            elif isinstance(a,list):
                assert len(a)==len(b)
                for x,y in zip(a,b):check(x,y)
            elif isinstance(a,(float,int)):assert math.isclose(a,b,rel_tol=1e-12,abs_tol=1e-11),(a,b)
            else:assert a==b
        check(old,d);print('NMC reference regeneration passed')
    else:OUT.write_text(json.dumps(d,indent=2)+'\n')
    print({k:len(v) for k,v in d.items()})
