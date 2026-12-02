#!/usr/bin/env python3
"""Independent numerical fixtures; no production JS imported. Run from any cwd.
Use --check to verify stored fixtures against recalculation (numeric tolerance).
"""
import argparse, json, platform
from pathlib import Path
import numpy as np
import scipy
from scipy.integrate import solve_ivp
from scipy.interpolate import BPoly
from scipy.optimize import brentq

OUT = Path(__file__).with_name('reference-data.json')
PROFILES = {'otc': dict(mu=398600.44, re=6378.137, J2=1.08263e-3),
            'wgs84': dict(mu=398600.4418, re=6378.137, J2=1.08262668e-3)}

def integrate(r, v, dt, c, j2=False, rtol=2.5e-14, atol=1e-13):
    def rhs(t,y):
        p=y[:3]; R=np.linalg.norm(p); a=-c['mu']*p/R**3
        if j2:
            # Gradient of specific potential correction mu*J2*Re² P2(z/r)/r³.
            # Differentiate r^-3 and z²*r^-5 separately.
            z=p[2]; k=c['mu']*c['J2']*c['re']**2/2
            a += -k*(6*z*np.array([0.,0.,1.])/R**5 - 15*z*z*p/R**7 + 3*p/R**5)
        return np.r_[y[3:],a]
    if dt==0:return np.r_[r,v]
    s=solve_ivp(rhs,(0,dt),np.r_[r,v],method='DOP853',rtol=rtol,atol=atol)
    if not s.success:raise RuntimeError(s.message)
    return s.y[:,-1]

def basis(y):
    R=y[:3]/np.linalg.norm(y[:3]); h=np.cross(y[:3],y[3:]); C=h/np.linalg.norm(h)
    return np.array([R,np.cross(C,R),C])

def foundations():
    # NumPy linear algebra and independent SciPy Brent/Bernstein implementations.
    rng=np.random.default_rng(314159)
    vectors=[]; matrices=[]; linear=[]; hermite=[]
    for i in range(16):
        a=rng.normal(size=3)*10; b=rng.normal(size=3)*5; k=float(rng.normal())
        vectors.append(dict(a=a.tolist(),b=b.tolist(),k=k,dot=float(a@b),cross=np.cross(a,b).tolist(),norm=float(np.linalg.norm(a)),unit=(a/np.linalg.norm(a)).tolist(),add=(a+b).tolist(),subtract=(a-b).tolist(),scale=(a*k).tolist()))
        A=rng.normal(size=(3,3)); B=rng.normal(size=(3,3)); x=rng.normal(size=3)
        matrices.append(dict(A=A.tolist(),B=B.tolist(),x=x.tolist(),matVec=(A@x).tolist(),matMul=(A@B).tolist(),transpose=A.T.tolist(),determinant=float(np.linalg.det(A))))
        # Diagonally dominant cases plus separate explicit row-swap and scale cases.
        M=A+5*np.eye(3); y=B[:,0]
        linear.append(dict(A=M.tolist(),b=y.tolist(),x=np.linalg.solve(M,y).tolist()))
        t0=float(i-8); t1=t0+float(1+i/3); t=t0+(t1-t0)*.37
        r0,v0,a0=rng.normal(size=(3,3));r1,v1,a1=rng.normal(size=(3,3))
        n0=dict(t=t0,r=r0.tolist(),v=v0.tolist(),a=a0.tolist());n1=dict(t=t1,r=r1.tolist(),v=v1.tolist(),a=a1.tolist())
        poly=BPoly.from_derivatives([t0,t1],[[r0,v0,a0],[r1,v1,a1]])
        hermite.append(dict(n0=n0,n1=n1,t=t,r=poly(t).tolist(),v=poly(t,nu=1).tolist(),a=poly(t,nu=2).tolist()))
    for A,b in [(np.array([[0.,2.],[3.,4.]]),np.array([4.,11.])),(np.diag([1e-20,1e20]),np.array([2e-20,3e20]))]:
        linear.append(dict(A=A.tolist(),b=b.tolist(),x=np.linalg.solve(A,b).tolist()))
    roots=[dict(kind='sqrt2',lo=0,hi=2,root=brentq(lambda x:x*x-2,0,2,xtol=1e-14)),dict(kind='cos',lo=0,hi=1,root=brentq(lambda x:np.cos(x)-x,0,1,xtol=1e-14))]
    return dict(method='NumPy 3-vector/matrix operations and solve; SciPy BPoly and brentq; seed 314159',vectors=vectors,matrices=matrices,linear=linear,hermite=hermite,roots=roots)

def frames_elements():
    # SciPy rotations; independent polar geometry from Cartesian central-force invariants.
    from scipy.spatial.transform import Rotation
    from datetime import datetime, timezone
    from decimal import Decimal, localcontext
    rows=[]; dates=[]; ric=[]
    for name,c in PROFILES.items():
        mu=c['mu']
        for j,(kind,e,inc,raan,argp,nu) in enumerate([
            ('circular',0,0,0,0,0.8),('circular',0,180,0,0,0.8),('circular',0,51.6,43,0,1.5),
            ('elliptical',.2,0,0,56,-.8),('elliptical',.2,180,0,56,-.8),('elliptical',.4,63,123,47,-1.3),
            ('elliptical',.999999,130,40,75,1.2),('parabolic',1,45,80,12,-1.2),
            ('parabolic',1,0,0,78,.8),('hyperbolic',1.5,140,71,54,-1.0),('hyperbolic',2,180,0,20,.8),
            ('elliptical',1e-8,.00001,20,50,.6),('hyperbolic',1.000001,75,17,19,.5)]):
            i,O,w=np.deg2rad([inc,raan,argp]); p=12000.
            Q=Rotation.from_euler('ZXZ',[O,i,w]).as_matrix()
            # r via polar equation; speed via radial and transverse components, not PQW velocity formula.
            R=p/(1+e*np.cos(nu)); h=np.sqrt(mu*p); er=np.array([np.cos(nu),np.sin(nu),0]); et=np.array([-np.sin(nu),np.cos(nu),0]);
            r=Q@(R*er); v=Q@((mu/h*e*np.sin(nu))*er+(h/R)*et)
            energy=mu*(e*e-1)/(2*p)
            rows.append(dict(profile=name,kind=kind,el=dict(p=p,e=e,i=i,raan=O,argp=w,nu=nu),Q=Q.tolist(),r=r.tolist(),v=v.tolist(),energy=energy,h=(Q@np.array([0,0,h])).tolist(),eVec=(Q@np.array([e,0,0])).tolist(),a=None if e==1 else p/(1-e*e)))
        # Independently differentiate propagated basis with J2 acceleration; target acceleration from velocity differences.
        for j2 in [False,True]:
            r=np.array([4800.,3300.,3900.]); v=np.array([-4.,5.9,1.7]); y=np.r_[r,v]; Q=basis(y)
            def sample(h):return integrate(r,v,h,c,j2)
            def derivative(h,fn):return (fn(sample(h))-fn(sample(-h)))/(2*h)
            dQ=(4*derivative(.05,basis)-derivative(.1,basis))/3
            a=(4*derivative(.05,lambda z:z[3:])-derivative(.1,lambda z:z[3:]))/3
            rho=np.array([23.,-42.,100.]); rate=np.array([.01,-.002,.003]);
            chaseR=r+Q.T@rho; chaseV=v+dQ.T@rho+Q.T@rate
            skew=-dQ@Q.T; omega=np.array([skew[2,1],skew[0,2],skew[1,0]])
            ric.append(dict(profile=name,j2=j2,target=dict(r=r.tolist(),v=v.tolist(),a=a.tolist()),chase=dict(r=chaseR.tolist(),v=chaseV.tolist()),Q=Q.tolist(),omega=omega.tolist(),rho=rho.tolist(),rhoDot=rate.tolist()))
    for iso,dut in [('1970-01-01T00:00:00Z',0),('2000-01-01T12:00:00Z',0),('2026-11-27T12:34:56.123Z',.27),('1960-01-01T00:00:00Z',-.4),('2050-06-01T00:00:00Z',.1)]:
        dt=datetime.fromisoformat(iso); ms=round(dt.timestamp()*1000)
        # Decimal evaluation of the specified polynomial (not an external physical Earth orientation oracle).
        with localcontext() as ctx:
            ctx.prec=40; D=Decimal; d=D(ms)/D(86400000)+D(str(dut))/D(86400)+D('2440587.5')-D('2451545'); c=d/D(36525)
            deg=D('280.46061837')+D('360.98564736629')*d+D('.000387933')*c*c-c*c*c/D(38710000)
            theta=np.deg2rad(float(deg%D(360))%360); jd=float(d+D(2451545))
        Q=Rotation.from_rotvec([0,0,-theta]).as_matrix(); r=np.array([7000.,-300.,500.]);v=np.array([1.,7.5,-.5]);
        # Finite difference of full rotation angle without wrapping; polynomial derivative via Decimal.
        rate=np.deg2rad(float((D('360.98564736629')+(2*D('.000387933')*c-3*c*c/D(38710000))/D(36525))/D(86400)))
        vf=Q@v-np.cross([0,0,rate],Q@r)
        dates.append(dict(iso=iso,dut=dut,ms=ms,jd=jd,theta=theta,rate=rate,Q=Q.tolist(),r=r.tolist(),v=v.tolist(),rf=(Q@r).tolist(),vf=vf.tolist()))
    return dict(method='SciPy intrinsic ZXZ rotations; radial/transverse velocity and conic energy; DOP853 basis differentiation; Decimal GMST model',conics=rows,ric=ric,dates=dates)

def kepler_cases():
    # Independent numerical trajectories; high-precision Stumpff evaluation.
    import mpmath as mp
    mp.mp.dps=60
    stumpff=[]; rows=[]; collisions=[]
    for z in [-100,-10,-.5000001,-.5,-1e-6,-1e-12,0,1e-12,1e-6,.5,.5000001,10,100]:
        zz=mp.mpf(str(z)); C=mp.nsum(lambda k:(-zz)**k/mp.factorial(2*k+2),[0,mp.inf]); S=mp.nsum(lambda k:(-zz)**k/mp.factorial(2*k+3),[0,mp.inf]); stumpff.append(dict(z=z,C=float(C),S=float(S)))
    for name,c in PROFILES.items():
        mu=c['mu']; r=[7000.,0.,0.]; speed=np.sqrt(mu/7000)
        for label,v,dt in [('near-parabolic-bound',[0,speed*np.sqrt(2-1e-8),0],1800),('near-parabolic-open',[0,speed*np.sqrt(2+1e-8),0],-1800),('inclined',[1,7,2],-2400),('radial-in',[-1,0,0],100),('radial-rest',[0,0,0],100),('radial-escape',[12,0,0],1000),('radial-escape-back',[12,0,0],-100),('radial-bound-back',[1,0,0],-100),('radial-parabolic',[speed*np.sqrt(2),0,0],100),('tiny-time',[0,8,0],1e-9)]:
            y=integrate(r,v,dt,c); y2=integrate(r,v,dt,c,rtol=1.1e-13,atol=1e-12)
            assert np.linalg.norm(y[:3]-y2[:3])<1e-7 and np.linalg.norm(y[3:]-y2[3:])<1e-10
            rows.append(dict(profile=name,kind=label,r=r,v=list(v),dt=dt,expected=dict(r=y[:3].tolist(),v=y[3:].tolist())))
        # Integrate radial travel time to collision using a different quadrature, r=R*s^2.
        from scipy.integrate import quad
        for v in [-1.,0.,-12.,-speed*np.sqrt(2)]:
            A=2-(v/speed)**2
            age=quad(lambda s:2*s*s/np.sqrt(2-A*s*s),0,1,epsabs=1e-13)[0]*7000/speed
            collisions.append(dict(profile=name,r=r,v=[v,0,0],dt=age*1.001))
    return dict(method='DOP853 tolerance cross-check; mpmath 60-digit Stumpff series; SciPy radial time quadrature',stumpff=stumpff,states=rows,collisions=collisions)

def cowell_cases():
    """Independent force formulas and DOP853 trajectories. SI drag/SRP, potential
    differentiation for gravity. The ephemeris series use the same specified model
    coefficients, not a high-fidelity external astronomical ephemeris."""
    import mpmath as mp
    from datetime import datetime, timezone
    from scipy.spatial.transform import Rotation
    from scipy.special import eval_legendre
    # Explicit original model constants. Only the required altitude bands for these cases.
    earths={name:{**p,'J3':-2.5327e-6,'J4':-1.6196e-6,
      'J22':1.8e-6 if name=='otc' else 1.8154298665865448e-6,
      'LON22':-15 if name=='otc' else -14.92878457844176,
      'omegaE':7.2921e-5 if name=='otc' else 7.292115e-5} for name,p in PROFILES.items()}
    au=149597870.7; mu_s=132712440018.;mu_m=4902.800066;pressure=1361/299792458
    # Use literal inputs as specified in shared.js. Density bands for independent trajectories.
    density_rows=np.array([[250,7.248e-11,45.546],[300,2.418e-11,53.628],[350,9.518e-12,53.298],[400,3.725e-12,58.515],[450,1.585e-12,60.828],[500,6.967e-13,63.822],[600,1.454e-13,71.835],[700,3.614e-14,88.667],[800,1.17e-14,124.64],[900,5.245e-15,181.05],[1000,3.019e-15,268]])
    def density(h):
        assert h>=250, h
        h0,rho,H=density_rows[np.searchsorted(density_rows[:,0],h,side='right')-1]
        return rho*np.exp((h0-h)/H)
    def days(epoch):return epoch/86400000-10957.5
    def sun(epoch):
        n=days(epoch);g=np.deg2rad(357.528+.9856003*n);l=np.deg2rad(280.46+.9856474*n+1.915*np.sin(g)+.02*np.sin(2*g));eps=np.deg2rad(23.439-4e-7*n)
        d=au*(1.00014-.01671*np.cos(g)-.00014*np.cos(2*g))
        return Rotation.from_euler('x',eps).apply(d*np.array([np.cos(l),np.sin(l),0.]))
    def moon(epoch):
        t=days(epoch)/36525
        def S(terms,fn):return sum(a*fn(np.deg2rad(b+c*t)) for a,b,c in terms)
        l=np.deg2rad(218.32+481267.881*t+S([(6.29,135,477198.87),(-1.27,259.3,-413335.36),(.66,235.7,890534.22),(.21,269.9,954397.74),(-.19,357.5,35999.05),(-.11,186.5,966404.03)],np.sin))
        b=np.deg2rad(S([(5.13,93.3,483202.02),(.28,228.2,960400.89),(-.28,318.3,6003.15),(-.17,217.6,-407332.21)],np.sin))
        p=np.deg2rad(.9508+S([(.0518,135,477198.87),(.0095,259.3,-413335.36),(.0078,235.7,890534.22),(.0028,269.9,954397.74)],np.cos))
        # Original rounded sine/cosine coefficients, not an exact rotation.
        q=np.array([np.cos(b)*np.cos(l),np.cos(b)*np.sin(l),np.sin(b)])
        return 6378.14/np.sin(p)*(np.array([[1,0,0],[0,.9175,-.3978],[0,.3978,.9175]])@q)
    def grad(p,fn):
        # Complex-step derivative; no finite differencing cancellation.
        return np.array([np.imag(fn(p.astype(complex)+1e-20j*axis))/1e-20 for axis in np.eye(3)])
    def zonal(r,c,n):
        # Polynomial coefficients from the independently generated Legendre basis.
        from numpy.polynomial.legendre import Legendre
        poly=Legendre.basis(n).convert(kind=np.polynomial.Polynomial)
        def U(p):
            R=np.sqrt(p@p);return -c['mu']/R*c[f'J{n}']*(c['re']/R)**n*poly(p[2]/R)
        return grad(r,U)
    def sectoral(r,epoch,c):
        d=days(epoch);T=d/36525;angle=np.deg2rad((280.46061837+360.98564736629*d+.000387933*T*T-T**3/38710000)%360)
        Q=Rotation.from_euler('z',-angle).as_matrix();phase=np.deg2rad(c['LON22']);p=Q@r
        def U(x):
            R=np.sqrt(x@x);return 3*c['mu']*c['re']**2*c['J22']*(np.cos(2*phase)*(x[0]**2-x[1]**2)+2*np.sin(2*phase)*x[0]*x[1])/R**5
        return Q.T@grad(p,U)
    def third(r,s,mu,high=False):
        if high:
            with mp.workdps(60):
                a=mp.matrix([mp.mpf(float(x)) for x in r]);b=mp.matrix([mp.mpf(float(x)) for x in s]);d=b-a
                return np.array([float(x) for x in mu*(d/mp.norm(d)**3-b/mp.norm(b)**3)])
        d=s-r;return mu*(d/np.linalg.norm(d)**3-s/np.linalg.norm(s)**3)
    def shadow(r,s,re):
        return np.dot(r,s)<0 and np.linalg.norm(np.cross(r,s))/np.linalg.norm(s)<re
    def terms(r,v,epoch,c):
        R=np.linalg.norm(r);s=sun(epoch);m=moon(epoch);d=r-s
        # Work in SI then convert back to km/s², independent of coded conversion.
        vrel=1000*(v-np.cross([0,0,c['omegaE']],r));drag=-.5*density(R-c['re'])*2.2*.01*np.linalg.norm(vrel)*vrel/1000
        srp=np.zeros(3) if shadow(r,s,c['re']) else pressure*1.3*.01*(au/np.linalg.norm(d))**2*d/np.linalg.norm(d)/1000
        return {'central':-c['mu']*r/R**3,'j2':zonal(r,c,2),'j34':zonal(r,c,3)+zonal(r,c,4),'j22':sectoral(r,epoch,c),'drag':drag,'sun':third(r,s,mu_s),'moon':third(r,m,mu_m),'srp':srp}
    epoch=datetime(2026,1,1,tzinfo=timezone.utc).timestamp()*1000
    forces=[]; trajectories=[]; bodies=[]
    for t in [epoch,epoch+123456789,946728000000.]:bodies.append(dict(epoch=t,sun=sun(t).tolist(),moon=moon(t).tolist()))
    for name,c in earths.items():
        for r,v in [(np.array([6700.,1200.,900.]),np.array([-1.5,7.2,2.])),(np.array([-7000.,0.,0.]),np.array([0.,-7.5,1.])),(np.array([0.,0.,7200.]),np.array([7.4,0.,0.]))]:
            a=terms(r,v,epoch,c);a['sun']=third(r,sun(epoch),mu_s,True);a['moon']=third(r,moon(epoch),mu_m,True)
            forces.append(dict(profile=name,r=r.tolist(),v=v.tolist(),epoch=epoch,terms={k:x.tolist() for k,x in a.items()},zonal3=zonal(r,c,3).tolist(),zonal4=zonal(r,c,4).tolist()))
        r=np.array([7000.,0.,0.]);v=np.array([0.,7.2,2.]);
        for ids,dt in [(['j2'],1800),(['j34'],600),(['j22'],600),(['drag'],600),(['sun','moon'],600),(['srp'],600),(['j2','j34','j22','drag','sun','moon','srp'],600),(['j2','j22'],-600)]:
            def rhs(t,y):
                a=terms(y[:3],y[3:],epoch+1000*t,c);return np.r_[y[3:],a['central']+sum((a[i] for i in ids),np.zeros(3))]
            # Avoid shadow crossings in these particular cases (separate shadow unit tests).
            a=solve_ivp(rhs,(0,dt),np.r_[r,v],method='DOP853',rtol=2.5e-14,atol=1e-13);b=solve_ivp(rhs,(0,dt),np.r_[r,v],method='DOP853',rtol=1.1e-13,atol=1e-12)
            assert a.success and b.success
            y=a.y[:,-1];z=b.y[:,-1];dr=np.linalg.norm(y[:3]-z[:3]);dv=np.linalg.norm(y[3:]-z[3:]);assert dr<1e-6 and dv<1e-9,(ids,dr,dv)
            trajectories.append(dict(profile=name,forces=ids,r=r.tolist(),v=v.tolist(),epoch=epoch,dt=dt,expected=dict(r=y[:3].tolist(),v=y[3:].tolist()),sensitivity=[float(dr),float(dv)]))
    return dict(method='Complex-step potential gradients, SI drag/radiation, 60-digit direct tidal acceleration, independently evaluated legacy ephemeris series, DOP853 tolerance cross-check',forces=forces,trajectories=trajectories,bodies=bodies)


def propagation_cases():
    """Independent dense DOP853 trajectories and spherical radius event references."""
    cases=[]; events=[]; long_arcs=[]
    for name,c in PROFILES.items():
        for label,r,v,j2 in [('elliptical',[7000.,0,0],[0,8.,0],False),('inclined-j2',[6700.,1200.,900.],[-1.5,7.2,2.],True),('hyperbolic',[7000.,0,0],[0,12.,0],False),('high-e',[7000.,0,0],[0,np.sqrt(c['mu']*1.99/7000),0],False)]:
            for dt in [-1800.,-31.7,12.3,421.8,1800.]:
                y=integrate(r,v,dt,c,j2);p=y[:3];R=np.linalg.norm(p);a=-c['mu']*p/R**3
                if j2:
                    z=p[2];k=c['mu']*c['J2']*c['re']**2/2
                    a += -k*(6*z*np.array([0.,0.,1.])/R**5-15*z*z*p/R**7+3*p/R**5)
                cases.append(dict(profile=name,label=label,r=r,v=v,j2=j2,dt=dt,expected=dict(r=p.tolist(),v=y[3:].tolist(),a=a.tolist())))
        # Both endpoints of a long ellipse can be above the protected radius even when
        # the intervening periapsis is below it. Start at apoapsis; crossing in both directions.
        for label,v in [('elliptical',[0.,6.,0.]),('radial',[-1.,0.,0.])]:
            r=np.array([7000.,0.,0.]);limit=6500.
            def rhs(t,y):return np.r_[y[3:],-c['mu']*y[:3]/np.linalg.norm(y[:3])**3]
            def event(t,y):return np.linalg.norm(y[:3])-limit
            event.terminal=True
            for direction in ([1,-1] if label=='elliptical' else [1]):
                sol=solve_ivp(rhs,(0,3000*direction),np.r_[r,v],events=event,method='DOP853',rtol=2.5e-14,atol=1e-13,max_step=20.)
                assert len(sol.t_events[0])==1
                tt=sol.t_events[0][0];y=sol.y_events[0][0]
                events.append(dict(profile=name,label=label,r=r.tolist(),v=v,limit=limit,direction=direction,time=float(tt),state=dict(r=y[:3].tolist(),v=y[3:].tolist())))
        # Representative page spans. Independent state construction in the orbital plane,
        # followed by a dense numerical integration; do not use the JS element converter.
        for label,a,e,nu,turns in [('LEO',6778,.001,10,5),('GPS',26560,.01,0,2),('Molniya',26600,.74,0,2),('GEO',42164,0,0,3),('transfer',24421,.7265,0,1)]:
            p=a*(1-e*e);ang=np.deg2rad(nu);r=p/(1+e*np.cos(ang))*np.array([np.cos(ang),np.sin(ang),0.]);v=np.sqrt(c['mu']/p)*np.array([-np.sin(ang),e+np.cos(ang),0.])
            P=2*np.pi*np.sqrt(a**3/c['mu']);times=np.linspace(0,turns*P,24)
            def rhs(t,y):return np.r_[y[3:],-c['mu']*y[:3]/np.linalg.norm(y[:3])**3]
            sol=solve_ivp(rhs,(0,times[-1]),np.r_[r,v],t_eval=times,method='DOP853',rtol=2.5e-14,atol=1e-13)
            assert sol.success
            long_arcs.append(dict(profile=name,label=label,turns=turns,r=r.tolist(),v=v.tolist(),times=times.tolist(),expected=sol.y.T.tolist()))
    return dict(method='DOP853 independent central/J2 trajectories and terminal spherical radius events; no production JS',cases=cases,events=events,longArcs=long_arcs)


def relative_cases():
    """Independent matrix exponential, DOP853 two-spacecraft trajectories and differentiated coordinates."""
    from scipy.linalg import expm
    from scipy.spatial.transform import Rotation
    cw=[]; exact=[]; mappings=[]; linear=[]
    rng=np.random.default_rng(8128)
    for name,c in PROFILES.items():
        for radius in [7000.,42164.]:
            n=np.sqrt(c['mu']/radius**3)
            # Scale velocities by n so the matrix exponential has dimensionless coefficients.
            A=np.zeros((6,6));A[:3,3:]=np.eye(3);A[3,0]=3;A[3,4]=2;A[4,3]=-2;A[5,2]=-1
            for q in [0.,1e-8,-.0003,.45,-1.2,np.pi,2*np.pi,13.7]:
                state=rng.normal(size=6)*10;state[3:]*=n
                S=np.diag([1,1,1,n,n,n]);P=S@expm(A*q)@np.linalg.inv(S)
                expected=P@state
                cw.append(dict(profile=name,radius=radius,n=n,t=q/n,state=state.tolist(),matrix=P.tolist(),expected=expected.tolist()))
        # Both target and chase are propagated independently. Derivatives use 5-point differences
        # of physical positions; no analytic rotating-frame angular velocity in the oracle.
        for j2 in [False,True]:
            rt=np.array([6700.,1200.,900.]);vt=np.array([-1.5,7.2,2.]);rc=rt+np.array([42.,-15.,76.]);vc=vt+np.array([.01,-.02,.03]);
            for t in [-600.,0.,37.5,800.]:
                def states(tt):return integrate(rt,vt,tt,c,j2),integrate(rc,vc,tt,c,j2)
                def coords(tt):
                    T,C=states(tt);Q=basis(T);R=np.linalg.norm(T[:3]);s=Q@(C[:3]-T[:3]);p=Q@C[:3];P=np.linalg.norm(p)
                    ang=np.arctan2(p[1],p[0]);lat=np.arcsin(p[2]/P)
                    return np.r_[s,P-R,R*ang,R*lat]
                def fd(h):return (coords(t-2*h)-8*coords(t-h)+8*coords(t+h)-coords(t+2*h))/(12*h)
                pos=coords(t);rate=fd(.2);rate2=fd(.1);assert np.linalg.norm(rate-rate2)<2e-9,(t,rate-rate2)
                T,C=states(t)
                exact.append(dict(profile=name,j2=j2,t=t,target=dict(r=rt.tolist(),v=vt.tolist()),chase=dict(r=rc.tolist(),v=vc.tolist()),rect=np.r_[pos[:3],rate[:3]].tolist(),curv=np.r_[pos[3:],rate[3:]].tolist(),range=float(np.linalg.norm(C[:3]-T[:3])),sensitivity=float(np.linalg.norm(rate-rate2))))
        # Independent COE construction and linearization: the exact relative initial state should
        # approach the course prediction quadratically as the element differences shrink.
        def rv(a,e,i,O,w,nu):
            p=a*(1-e*e);Q=Rotation.from_euler('ZXZ',[O,i,w]).as_matrix();r=Q@(p/(1+e*np.cos(nu))*np.array([np.cos(nu),np.sin(nu),0]));v=Q@(np.sqrt(c['mu']/p)*np.array([-np.sin(nu),e+np.cos(nu),0]));return np.r_[r,v]
        for inc in [0.,.8,np.pi]:
            for f in [1.,.1,.01]:
                a=7000.;O=.3;w=.6;nu=.9;n=np.sqrt(c['mu']/a**3);T=rv(a,0,inc,O,w,nu)
                ic=inc+(.0002*f if inc<np.pi else -.0002*f);chase=dict(a=a+.7*f,e=.00015*f,i=ic,raan=O+.0003*f,argp=w+.0001*f,nu=nu+.0002*f)
                C=rv(*[chase[k] for k in ['a','e','i','raan','argp','nu']]);Q=basis(T);rho=Q@(C[:3]-T[:3]);rate=Q@(C[3:]-T[3:])-np.cross([0,0,n],rho)
                mappings.append(dict(profile=name,target=dict(a=a,e=0,i=inc,raan=O,argp=w,nu=nu),chase=chase,f=f,n=n,exact=np.r_[rho,rate].tolist()))
        # Direct nonlinear comparison to CW for a circular reference, initial offsets scaled.
        a=7000.;n=np.sqrt(c['mu']/a**3);T=np.array([a,0,0,0,a*n,0]);t=1000.
        A=np.zeros((6,6));A[:3,3:]=np.eye(3);A[3,0]=3;A[3,4]=2;A[4,3]=-2;A[5,2]=-1;S=np.diag([1,1,1,n,n,n]);P=S@expm(A*n*t)@np.linalg.inv(S)
        for f in [1.,.1,.01]:
            s=f*np.array([10.,-7.,5.,.002,-.003,.004]);C=T+np.r_[s[:3],s[3:]+np.cross([0,0,n],s[:3])];T1=integrate(T[:3],T[3:],t,c);C1=integrate(C[:3],C[3:],t,c);Q=basis(T1);rho=Q@(C1[:3]-T1[:3]);rate=Q@(C1[3:]-T1[3:])-np.cross([0,0,n],rho)
            linear.append(dict(profile=name,f=f,n=n,t=t,state=s.tolist(),target=dict(r=T[:3].tolist(),v=T[3:].tolist()),chase=dict(r=C[:3].tolist(),v=C[3:].tolist()),cw=(P@s).tolist(),nonlinear=np.r_[rho,rate].tolist()))
    return dict(method='SciPy expm of dimensionless CW dynamics, DOP853 independent trajectories, five-point coordinate derivatives, independent SciPy Euler rotations and shrinking-offset linearization',cw=cw,exact=exact,mappings=mappings,linear=linear)

def generate():
    cases=[]; frames=[]; conics=[]
    for name,c in PROFILES.items():
        mu=c['mu']; r=[7000.,0.,0.]; speed=np.sqrt(mu/7000)
        for label,v,times in [('circular',[0,speed,0],[0,600,-600,2*np.pi*7000/speed]),('example',[0,8,0],[600,1200,1800]),('high-e',[0,np.sqrt(mu*1.99/7000),0],[3600]),('parabolic',[0,np.sqrt(2)*speed,0],[1200,-1200]),('hyperbolic',[0,12,0],[1200,-1200]),('radial-out',[1,0,0],[100])]:
            for dt in times:
                y=integrate(r,v,dt,c); y2=integrate(r,v,dt,c,rtol=1.1e-13,atol=1e-12)
                dr=float(np.linalg.norm(y[:3]-y2[:3])); dv=float(np.linalg.norm(y[3:]-y2[3:]))
                if dr>1e-7 or dv>1e-10:raise RuntimeError(f'Oracle sensitivity {label}: {dr} {dv}')
                if label=='circular':
                    theta=dt*speed/7000; exact=np.array([7000*np.cos(theta),7000*np.sin(theta),0,-speed*np.sin(theta),speed*np.cos(theta),0]); assert np.linalg.norm(y[:3]-exact[:3])<1e-7
                    y=exact
                cases.append(dict(id=f'{name}-{label}-{len(cases)}',profile=name,kind=label,r=r,v=list(v),dt=float(dt),expected=dict(r=y[:3].tolist(),v=y[3:].tolist()),oracleSensitivity=dict(rKm=dr,vKmS=dv)))
        # inclined, non-node target: arbitrary orientation, circular osculating speed
        inc=np.deg2rad(51.6); u=np.deg2rad(40); p=np.array([np.cos(u),np.sin(u)*np.cos(inc),np.sin(u)*np.sin(inc)])*7000
        v=speed*np.array([-np.sin(u),np.cos(u)*np.cos(inc),np.cos(u)*np.sin(inc)])
        y=np.r_[p,v]; Q=basis(y); rho=np.array([0.,0.,100.]);
        def qdot(h):return (basis(integrate(p,v,h,c,True))-basis(integrate(p,v,-h,c,True)))/(2*h)
        # Richardson central difference, independent of analytic omega formula.
        dQ=(4*qdot(.05)-qdot(.1))/3; dQ2=(4*qdot(.025)-qdot(.05))/3
        assert np.linalg.norm((dQ-dQ2).T@rho)<1e-9
        chaseR=p+Q.T@rho; chaseV=v+dQ.T@rho
        frames.append(dict(profile=name,target=dict(r=p.tolist(),v=v.tolist()),chase=dict(r=chaseR.tolist(),v=chaseV.tolist()),rho=rho.tolist(),rhoDot=[0,0,0],basisDerivative=dQ.tolist(),fdSensitivityKmS=float(np.linalg.norm((dQ-dQ2).T@rho))))
        for label,vel in [('circular',[0,speed,0]),('elliptical',[0,8,0]),('parabolic',[0,np.sqrt(2)*speed,0]),('hyperbolic',[0,12,0]),('radial',[1,0,0])]:
            conics.append(dict(profile=name,kind=label,r=r,v=list(vel)))
    return dict(schemaVersion=1,provenance=dict(python=platform.python_version(),numpy=np.__version__,scipy=scipy.__version__,method='DOP853, circular analytic cross-check, independent finite-difference RIC basis; no production JS',epoch='2026-01-01T00:00:00Z',rtol=2.5e-14,atol=1e-13),profiles=PROFILES,tolerances=dict(keplerPositionKm=1e-6,keplerVelocityKmS=1e-9,pd78PositionKm=1e-5,pd78VelocityKmS=1e-8,rk4HighEPositionKm=.1,rk4HighEVelocityKmS=1e-4,ricRateKmS=1e-8,ricPositionKm=1e-8),twoBody=cases,ric=frames,conics=conics,foundations=foundations(),framesElements=frames_elements(),kepler=kepler_cases(),cowell=cowell_cases(),propagation=propagation_cases(),relative=relative_cases())

def check(a,b,path='root'):
    if isinstance(a,dict):
        assert a.keys()==b.keys(),path
        for k in a:
            if path=='root.provenance' and k in ('python','numpy','scipy'):continue
            check(a[k],b[k],path+'.'+k)
    elif isinstance(a,list):
        assert len(a)==len(b),path
        for i,(x,y) in enumerate(zip(a,b)):check(x,y,f'{path}[{i}]')
    elif isinstance(a,(int,float)) and not isinstance(a,bool):
        assert np.isclose(a,b,rtol=1e-12,atol=1e-10),f'{path}: {a} != {b}'
    else:assert a==b,path
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--check',action='store_true');args=ap.parse_args(); data=generate()
    if args.check:check(json.loads(OUT.read_text()),data);print('Reference fixtures reproduced within numerical comparison tolerance.')
    else:OUT.write_text(json.dumps(data,indent=2,allow_nan=False)+'\n');print(f'Wrote {len(data["twoBody"])} two-body and {len(data["ric"])} RIC fixtures and foundations.')
