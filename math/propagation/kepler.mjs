// Portable, explicit-mu two-body propagation. km, km/s, seconds; point-mass gravity.
import {finite,norm,dot,cross,scale,add,unit,TWO_PI,wrapPi} from '../foundations/vectors.mjs';
import {validateMu} from '../foundations/constants/profiles.mjs';
const EPS=Number.EPSILON;
function setup(r,v,dt,mu) {
    validateMu(mu); finite(dt); const R=norm(r); norm(v);
    if (!(R>0)) throw new RangeError('Zero radius: collision singularity');
    // @eq KEP-003 — Equation (50)
    const V=finite(Math.sqrt(mu/R)), T=finite(R/V), u=scale(v,1/V), q=unit(r);
    if (!(V>0&&T>0)) throw new RangeError('Unrepresentable scaling');
    const A=finite(2-dot(u,u)), eta=dot(q,u), radial=norm(cross(q,u))===0;
    return {R,V,T,A,eta,radial,tau:finite(dt/T)};
}
// @eq KEP-004 — Equation (51)
function reducedTime(tau,A) {
    if(A<=0) return tau;
    const period=TWO_PI/(A*Math.sqrt(A));
    return Number.isFinite(period)?tau%period:tau;
}
/** Stable x-sin(x) close to zero. */
function xMinusSin(x) {
    if(Math.abs(x)>.5) return x-Math.sin(x);
    // @eq KEP-005 — Equation (52)
    let term=x*x*x/6,sum=term;
    for(let k=1;k<12;k++){term*=-x*x/((2*k+2)*(2*k+3));sum+=term;}
    return sum;
}
/** C(z), S(z) with series near zero and closed forms elsewhere. */
export function stumpff(z) {
    finite(z);
    // @eq KEP-006 — Equation (53)
    if(Math.abs(z)<=.5){let c=.5,s=1/6,tc=c,ts=s;
        for(let k=1;k<=16;k++){tc*=-z/((2*k+1)*(2*k+2));ts*=-z/((2*k+2)*(2*k+3));c+=tc;s+=ts;}
        return {C:c,S:s};
    }
    // @eq KEP-007 — Equation (54)
    const y=Math.sqrt(Math.abs(z));
    if(z>0)return {C:2*(Math.sin(y/2)/y)**2,S:xMinusSin(y)/y/y/y};
    return {C:finite(2*(Math.sinh(y/2)/y)**2),S:finite((Math.sinh(y)-y)/y/y/y)};
}
/** Monotone bracketed Newton; accept a computed zero or small residual AND correction. */
function solveRoot(evaluate,lo,hi,guess,scaleF,maxIterations) {
    if(!Number.isSafeInteger(maxIterations)||maxIterations<1)throw new RangeError('Invalid iteration limit');
    if(evaluate(lo)[0]>0||evaluate(hi)[0]<0)throw new RangeError('Root not bracketed');
    let x=Math.max(lo,Math.min(hi,guess)); const history=[];
    for(let k=0;k<maxIterations;k++){
        const [F,dF]=evaluate(x); finite(F); finite(dF);
        // @eq KEP-008 — Equation (55)
        const correction=dF>0?F/dF:Infinity;
        history.push({x,residual:F,correction});
        if(F===0||(Math.abs(F)<=16*EPS*scaleF&&Math.abs(correction)<=16*EPS*Math.max(Math.abs(x),Number.MIN_VALUE)))
            return {x,iterations:k+1,residual:F,history};
        if(F<0)lo=x;else hi=x;
        const trial=x-correction;
        const next=trial>lo&&trial<hi?trial:lo+(hi-lo)/2;
        if(next===x)throw new RangeError('Kepler root stagnated before convergence');
        x=next;
    }
    throw new RangeError('Kepler root iteration limit');
}
/** Time since the last collision on the outgoing radial branch, in scaled time. */
function radialAge(A) {
    // @eq KEP-009 — Equation (56)
    if(Math.abs(A)<.01){let term=1,sum=2/3;
        for(let k=1;k<=16;k++){term*=A/2*(2*k-1)/(2*k);sum+=term/(k+1.5);}
        return sum/Math.SQRT2;
    }
    if(A>0){const E=2*Math.asin(Math.sqrt(Math.min(1,A/2)));return xMinusSin(E)/(A*Math.sqrt(A));}
    const B=-A,H=2*Math.asinh(Math.sqrt(B/2));return (Math.sinh(H)-H)/(B*Math.sqrt(B));
}
function guardRadial(A,eta,tau) {
    // @eq KEP-010 — Equation (57)
    const age=radialAge(A),toward=eta*tau<0;
    const limit=toward?age:A>0?TWO_PI/(A*Math.sqrt(A))-age:Infinity;
    if(Math.abs(tau)>=limit*(1-32*EPS))throw new RangeError('Radial propagation reaches collision');
}
/** Elliptical difference equation; no orbital angles required. Near-parabolic cases use universal variables. */
export function propagateElliptical(r0,v0,dt,mu,{maxIterations=128}={}) {
    const {R,V,T,A,eta,radial,tau}=setup(r0,v0,dt,mu);
    if(!(A>0)||radial)throw new RangeError('Elliptical method requires a bound nonradial orbit');
    if(A<1e-4)return propagateUniversal(r0,v0,dt,mu,{maxIterations});
    // @eq KEP-011 — Equation (58) (mean anomaly change)
    const t=reducedTime(tau,A), n=A*Math.sqrt(A), M=n*t;
    if(t===0)return {r:r0.slice(),v:v0.slice(),method:'elliptical',iterations:0,residual:0,history:[]};
    // @eq KEP-011 — Equation (58)
    const c=1-A,s=eta*Math.sqrt(A);
    // @eq KEP-012 — Equation (59)
    const evaluate=x=>{const omc=2*Math.sin(x/2)**2;return [xMinusSin(x)+A*Math.sin(x)+s*omc-M,A+c*omc+s*Math.sin(x)];};
    const root=solveRoot(evaluate,M-2,M+2,M,Math.abs(M),maxIterations),x=root.x,omc=2*Math.sin(x/2)**2;
    // @eq KEP-013 — Equation (60)
    const f=1-omc/A,g=T*(t-xMinusSin(x)/n);
    // @eq KEP-014 — Equation (61) (position)
    const r=add(scale(r0,f),scale(v0,g)),rho=norm(r)/R;
    if(!(rho>0))throw new RangeError('Collision singularity');
    // @eq KEP-013 — Equation (60) (velocity coefficients)
    const fd=-Math.sin(x)/(T*Math.sqrt(A)*rho),gd=1-omc/(A*rho);
    // @eq KEP-014 — Equation (61)
    const v=add(scale(r0,fd),scale(v0,gd));
    return {r,v,method:'elliptical',...root,coefficients:{f,g,fd,gd},reducedDt:t*T};
}
/** Universal-variable solver for any conic, before point-mass collision. */
export function propagateUniversal(r0,v0,dt,mu,{maxIterations=128}={}) {
    const {R,T,A,eta,radial,tau}=setup(r0,v0,dt,mu);
    if(radial&&tau!==0)guardRadial(A,eta,tau);
    const t=radial?tau:reducedTime(tau,A);
    if(t===0)return {r:r0.slice(),v:v0.slice(),method:'universal',iterations:0,residual:0,history:[]};
    const sign=Math.sign(t),target=Math.abs(t);
    // @eq KEP-015 — Equation (62)
    const evaluate=y=>{const x=sign*y,z=A*x*x,{C,S}=stumpff(z);
        return [sign*(x+eta*x*x*C+(1-A)*x*x*x*S)-target,
            1+eta*x*(1-z*S)+(1-A)*x*x*C];};
    // @eq KEP-017 — Equation (64)
    let cap=Infinity;
    if(radial&&A>0){const E=2*Math.asin(Math.sqrt(Math.min(1,A/2)));cap=(eta*sign>=0?TWO_PI-E:E)/Math.sqrt(A);}
    else if(radial&&eta*sign<0)cap=A<0?2*Math.asinh(Math.sqrt(-A/2))/Math.sqrt(-A):Math.SQRT2;
    let hi=Math.min(target,1,cap);
    for(let k=0;evaluate(hi)[0]<0;k++){
        if(k>=1024||hi===cap)throw new RangeError('Universal bracket limit');
        hi=Math.min(2*hi,cap); finite(hi);
    }
    const root=solveRoot(evaluate,0,hi,Math.min(target,hi),target,maxIterations),x=sign*root.x,z=A*x*x,{C,S}=stumpff(z);
    // @eq KEP-016 — Equation (63)
    const f=1-x*x*C,g=T*(t-x*x*x*S);
    // @eq KEP-014 — Equation (61) (position)
    const r=add(scale(r0,f),scale(v0,g)),rho=norm(r)/R;
    if(!(rho>0))throw new RangeError('Collision singularity');
    // @eq KEP-016 — Equation (63) (velocity coefficients)
    const fd=x*(z*S-1)/(T*rho),gd=1-x*x*C/rho;
    // @eq KEP-014 — Equation (61)
    const v=add(scale(r0,fd),scale(v0,gd));
    return {r,v,method:'universal',...root,x,coefficients:{f,g,fd,gd},reducedDt:t*T};
}
/** Default analytical dispatcher; open/radial and near-parabolic cases use universal variables. */
export function propagateKepler(r,v,dt,mu,options={}) {
    const {A,radial}=setup(r,v,dt,mu);
    // @eq KEP-018 — Equation (65)
    return A>=1e-4&&!radial?propagateElliptical(r,v,dt,mu,options):propagateUniversal(r,v,dt,mu,options);
}

/** Scalar elliptic Kepler equation. Signed mean anomaly in radians; preserve whole revolutions.
 * For very large angles the original binary64 phase resolution is a limiting factor. */
export function solveEllipticAnomaly(M,e){
    finite(M);validateEllipticEccentricity(e);
    const m=wrapPi(M),target=Math.abs(m);
    if(target===0||e===0)return M;
    // @eq RMO-010 — Equation (121): monotonic Kepler equation, stable near E=0.
    const evaluate=E=>[xMinusSin(E)+(1-e)*Math.sin(E)-target,(1-e)+2*e*Math.sin(E/2)**2];
    const root=solveRoot(evaluate,0,Math.PI,Math.min(Math.PI,target+e*Math.sin(target)),target,128);
    return finite(M-m+Math.sign(m)*root.x);
}
function validateEllipticEccentricity(e){if(!(finite(e)>=0&&e<1))throw new RangeError('Expected 0 <= e < 1');}
/** Principal eccentric anomaly in radians. */
export function ellipticEccentricFromTrue(nu,e){
    finite(nu);validateEllipticEccentricity(e);
    // @eq RMO-009 — Equation (120)
    return Math.atan2(Math.sqrt((1-e)*(1+e))*Math.sin(nu),e+Math.cos(nu));
}
/** Principal mean anomaly in radians. */
export function ellipticMeanFromTrue(nu,e){
    const E=ellipticEccentricFromTrue(nu,e);
    // @eq RMO-009 — Equation (120): algebraically E-e sin E.
    return ellipticMeanFromEccentric(E,e);
}
/** True anomaly in radians, half-angle representation (equivalent modulo 2pi to Eq. 121). */
export function ellipticTrueFromEccentric(E,e){
    finite(E);validateEllipticEccentricity(e);
    // @eq RMO-010 — Equation (121)
    return 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2));
}

/** Unwrapped mean anomaly for a supplied eccentric anomaly; preserve full revolutions. */
export function ellipticMeanFromEccentric(E,e){
    finite(E);validateEllipticEccentricity(e);
    // @eq RMO-009 — Equation (120)
    return finite(xMinusSin(E)+(1-e)*Math.sin(E));
}
