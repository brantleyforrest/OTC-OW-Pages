"""Independent references: integrate Kepler/J2 trajectories, average Gauss rates,
solve scalar libration, and use independent geometry for Sun/Earth/Moon.
Reproduces the same educational physical models, not observational ephemerides.
"""
import argparse,json,math,pathlib
import numpy as np
from scipy.integrate import solve_ivp, quad_vec
from scipy.spatial.transform import Rotation
from scipy.special import ellipk
from scipy.optimize import brentq
import mpmath as mp
ROOT=pathlib.Path(__file__).resolve().parent
OUT=ROOT/'supplementary-reference.json'
TAU=2*np.pi; DAY=86400.; RE=6378.137
PROFILES={'otc':(398600.44,.00108263,7.2921e-5,1.8e-6,-15.),'wgs84':(398600.4418,.00108262668,7.292115e-5,1.8154298665865448e-6,-14.92878457844176)}
# Inputs to the educational atmosphere; copied from original constants/shared.js.
ROWS=np.array([[250,7.248e-11,45.546],[300,2.418e-11,53.628],[350,9.518e-12,53.298],[400,3.725e-12,58.515],[450,1.585e-12,60.828],[500,6.967e-13,63.822],[600,1.454e-13,71.835],[700,3.614e-14,88.667],[800,1.17e-14,124.64],[900,5.245e-15,181.05],[1000,3.019e-15,268]])
def rho(h):
    assert h>=250
    h0,r,H=ROWS[np.searchsorted(ROWS[:,0],h,side='right')-1];return r*np.exp((h0-h)/H)
def rot(O,i,w):return Rotation.from_euler('ZXZ',[O,i,w])
def cart(a,e,i,O,w,f,mu):
    p=a*(1-e*e);r=p/(1+e*np.cos(f));Q=rot(O,i,w)
    return np.r_[Q.apply([r*np.cos(f),r*np.sin(f),0]),Q.apply(np.sqrt(mu/p)*np.array([-np.sin(f),e+np.cos(f),0]))]
def mean(f,e):
    # Half-angle form independent from atan2(sqrt(1-e²)sin f,e+cos f).
    E=2*np.arctan2(np.sqrt(1-e)*np.sin(f/2),np.sqrt(1+e)*np.cos(f/2));return E-e*np.sin(E)
def gmst(ms):
    mp.mp.dps=45;d=mp.mpf(str(ms))/86400000-mp.mpf('10957.5');T=d/36525
    return float(mp.fmod(mp.mpf('280.46061837')+mp.mpf('360.98564736629')*d+mp.mpf('.000387933')*T*T-T*T*T/38710000,360)*mp.pi/180)
def angle(a,b):
    a=np.array(a);b=np.array(b);return np.arctan2(np.linalg.norm(np.cross(a,b)),np.dot(a,b))
def ephemeris(ms):
    # Same published low-order coefficient inputs as force model, independent NumPy/SciPy rotations.
    d=ms/86400000-10957.5;g=np.deg2rad(357.528+.9856003*d);l=np.deg2rad(280.46+.9856474*d+1.915*np.sin(g)+.02*np.sin(2*g));eps=np.deg2rad(23.439-4e-7*d)
    D=149597870.7*(1.00014-.01671*np.cos(g)-.00014*np.cos(2*g));s=Rotation.from_euler('x',eps).apply(D*np.array([np.cos(l),np.sin(l),0.]))
    t=d/36525;S=lambda terms,fn:sum(a*fn(np.deg2rad(b+c*t)) for a,b,c in terms)
    l=np.deg2rad(218.32+481267.881*t+S([(6.29,135,477198.87),(-1.27,259.3,-413335.36),(.66,235.7,890534.22),(.21,269.9,954397.74),(-.19,357.5,35999.05),(-.11,186.5,966404.03)],np.sin))
    b=np.deg2rad(S([(5.13,93.3,483202.02),(.28,228.2,960400.89),(-.28,318.3,6003.15),(-.17,217.6,-407332.21)],np.sin));p=np.deg2rad(.9508+S([(.0518,135,477198.87),(.0095,259.3,-413335.36),(.0078,235.7,890534.22),(.0028,269.9,954397.74)],np.cos))
    q=np.array([np.cos(b)*np.cos(l),np.cos(b)*np.sin(l),np.sin(b)]);m=6378.14/np.sin(p)*(np.array([[1,0,0],[0,.9175,-.3978],[0,.3978,.9175]])@q)
    return s,m
def j2_average(a,e,i,w,mu,J):
    h=np.sqrt(mu*a*(1-e*e));P=TAU*np.sqrt(a**3/mu);p=a*(1-e*e)
    def fn(f):
        state=cart(a,e,i,.4,w,f,mu);r,v=state[:3],state[3:];R=np.linalg.norm(r);er=r/R;ec=np.cross(r,v)/h;et=np.cross(ec,er);q=5*(r[2]/R)**2
        acc=1.5*J*mu*RE**2/R**5*np.array([r[0]*(q-1),r[1]*(q-1),r[2]*(q-3)])
        ar,at,an=np.array([er,et,ec])@acc;u=w+f;dO=R*np.sin(u)*an/(h*np.sin(i));dw=(-p*np.cos(f)*ar+(p+R)*np.sin(f)*at)/(h*e)-np.cos(i)*dO
        return np.array([dO,dw])*R**2/h/P
    return quad_vec(fn,0,TAU,epsabs=1e-16,epsrel=1e-11)[0]
def drag_average(a,e,mu,B,N=None):
    # Derive rates from instantaneous energy and eccentricity vector derivatives,
    # not from the production averaged drag expressions. Integration in eccentric anomaly.
    def vector(E):
        c,s=np.cos(E),np.sin(E);q=1-e*c;r=np.array([a*(c-e),a*np.sqrt(1-e*e)*s,0.]);v=np.sqrt(mu/a)/q*np.array([-s,np.sqrt(1-e*e)*c,0.]);R=np.linalg.norm(r)
        acc=-500*B*rho(R-RE)*np.linalg.norm(v)*v;h=np.cross(r,v);ed=(np.cross(acc,h)+np.cross(v,np.cross(r,acc)))/mu
        return np.array([2*a*a/mu*np.dot(v,acc),0 if e==0 else ed[0]])*q/TAU
    if N:return np.mean([vector(E)*TAU for E in TAU*(np.arange(N)+.5)/N],axis=0)
    points=[]
    if e:
        for alt in ROWS[:,0]:
            c=(1-(alt+RE)/a)/e
            if abs(c)<1:points.extend([np.arccos(c),TAU-np.arccos(c)])
    return quad_vec(vector,0,TAU,epsabs=1e-15,epsrel=1e-10,points=sorted(points))[0]
def build():
    out={'ground':[],'j2':[],'drag':[],'decay':[],'geo':[],'bodies':[],'phases':[]}
    for profile,(mu,J,omega,J22,lon22) in PROFILES.items():
        for a,e,i,O,w,f in [(7000,0,.7,.3,0,1.2),(10000,.25,1.1,2,.4,2.5),(26560,.71,1.8,.6,4.5,5.2)]:
            r0=cart(a,e,i,O,w,f,mu);P=TAU*np.sqrt(a**3/mu);n=TAU/P;ms=1767225600000.
            times=[-P/4,0.,P/5,P];result=[]
            for t in times:
                sol=solve_ivp(lambda t,y:np.r_[y[3:],-mu*y[:3]/np.linalg.norm(y[:3])**3],(0,t),r0,rtol=2.5e-14,atol=1e-13,method='DOP853') if t else None
                y=sol.y[:,-1] if sol else r0;assert sol is None or sol.success
                r=y[:3];p=Rotation.from_euler('z',-gmst(ms+1000*t)).apply(r/np.linalg.norm(r));u=Rotation.from_euler('z',-(.4+omega*t)).apply(r/np.linalg.norm(r));result.append(dict(t=t,position=r.tolist(),fixed=p.tolist(),uniform=u.tolist()))
            cur,up,dn=mean(f,e),mean(-w,e),mean(np.pi-w,e);elapsed=(cur-up)%TAU/n;down=(dn-cur)%TAU/n
            out['ground'].append(dict(profile=profile,coe=dict(a=a,e=e,i=i,argp=w,nu=f),r=r0[:3].tolist(),v=r0[3:].tolist(),epoch=ms,times=times,samples=result,nodes=[elapsed,P-elapsed,down],period=P,shift=-omega*P))
        for a,e,i,w in [(7200,.05,.7,.4),(12000,.3,1.107,.9),(26560,.71,1.9,2.)]:
            rates=j2_average(a,e,i,w,mu,J);out['j2'].append(dict(profile=profile,a=a,e=e,i=i,rates=rates.tolist()))
        for a,e in [(RE+420,0),(RE+520,.005),(RE+650,.025)]:
            B=.022;exact=drag_average(a,e,mu,B);discrete=drag_average(a,e,mu,B,N=360)
            out['drag'].append(dict(profile=profile,a=a,e=e,B=B,exact=exact.tolist(),discrete=discrete.tolist()))
        a,e=RE+450,.003;B=.022;duration=86400.
        sol=solve_ivp(lambda t,y:drag_average(*y,mu,B,N=360),(0,duration),[a,e],method='DOP853',rtol=1e-12,atol=1e-12);assert sol.success
        out['decay'].append(dict(profile=profile,a=a,e=e,duration=duration,final=sol.y[:,-1].tolist()))
        rgeo=42164.;phase=np.deg2rad(lon22);K=18*mu*RE**2*J22/rgeo**5;lon0=phase+np.pi/2+.2;rate0=1e-9;dt=30*DAY
        sol=solve_ivp(lambda t,y:[y[1],K*np.sin(2*(y[0]-phase))],(0,dt),[lon0,rate0],method='DOP853',rtol=1e-13,atol=1e-16);assert sol.success
        out['geo'].append(dict(profile=profile,rGeo=rgeo,phase=phase,initial=dict(longitude=lon0,rate=rate0),dt=dt,final=sol.y[:,-1].tolist(),periods=[[float(A),float(4*ellipk(np.sin(A)**2)/np.sqrt(2*K))] for A in [0,.2,.8,1.5]]))
        for ms in [946728000000.,1767225600000.,1767225600000.+7*DAY*1000,1767225600000.+14*DAY*1000,1767225600000.+29.53*DAY*1000,1767225600000.+365.2422*DAY*1000]:
            s,m=ephemeris(ms);b=m*4902.800066/(mu+4902.800066);alpha=angle(s-m,-m);Q=Rotation.from_euler('z',-gmst(ms));out['bodies'].append(dict(profile=profile,epoch=ms,sun=s.tolist(),moon=m.tolist(),barycenter=b.tolist(),fixedSun=Q.apply(s).tolist(),fixedMoon=Q.apply(m).tolist(),elongation=angle(s,m),phaseAngle=alpha,illumination=(1+np.cos(alpha))/2))
    for m in [[4e5,0,0],[0,4e5,0],[-4e5,0,0],[0,-4e5,0],[2e5,1e5,3e5]]:
        s=np.array([1.5e8,0,0]);m=np.array(m);a=angle(s-m,-m);out['phases'].append(dict(sun=s.tolist(),moon=m.tolist(),elongation=angle(s,m),phaseAngle=a,illumination=(1+np.cos(a))/2))
    return out
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args();d=build()
    if args.check:
        def check(a,b):
            if isinstance(a,dict):
                assert a.keys()==b.keys()
                for k in a:check(a[k],b[k])
            elif isinstance(a,list):
                assert len(a)==len(b)
                for x,y in zip(a,b):check(x,y)
            elif isinstance(a,(int,float)):assert math.isclose(a,b,rel_tol=1e-11,abs_tol=1e-12),(a,b)
            else:assert a==b
        check(json.loads(OUT.read_text()),d);print('Supplementary reference regeneration passed')
    else:OUT.write_text(json.dumps(d,indent=2)+'\n')
    print({k:len(v) for k,v in d.items()})
