// Course CW modal coordinates (RMOEs); phases are radians, not legacy degrees.
import {finite,wrapPositive,TWO_PI,wrapSigned,dot,add,scale} from '../foundations/vectors.mjs';
import {relativeState6,validateMeanMotion,circularMeanMotion} from './cw.mjs';
import {pqwToEciMatrix} from '../frames/frames.mjs';
import {solveEllipticAnomaly,ellipticMeanFromTrue,ellipticTrueFromEccentric} from '../propagation/kepler.mjs';
function mode(m){for(const k of ['xc','yc0','C','zmax'])finite(m[k]);if(m.C<0||m.zmax<0)throw new RangeError('Negative amplitude');for(const [k,a] of [['M0',m.C],['dM0',m.zmax]]){if(m[k]===null){if(a!==0)throw new RangeError('Nonzero amplitude requires phase');}else finite(m[k]);}return m;}
const phase=(y,x,a)=>a===0?null:wrapPositive(Math.atan2(y,x),TWO_PI);
export function rmoeFromState(state,n){
    relativeState6(state);validateMeanMotion(n);const [x,y,z,u,v,w]=state;
    // @eq RMO-001 — Equation (112)
    const xc=finite(4*x+2*v/n),yc0=finite(y-2*u/n),C=finite(Math.hypot(xc-x,u/n)),zmax=finite(Math.hypot(z,w/n));
    return {xc,yc0,C,zmax,M0:phase(u/n,xc-x,C),dM0:phase(z,w/n,zmax)};
}
export function stateFromRmoe(m,n,t=0){
    mode(m);validateMeanMotion(n);finite(t);const M=finite(n*t+(m.M0??0)),D=finite(n*t+(m.dM0??0));
    // @eq RMO-002 — Equation (113)
    const drift=-1.5*n*m.xc;
    return [m.xc-m.C*Math.cos(M),m.yc0+drift*t+2*m.C*Math.sin(M),m.zmax*Math.sin(D),n*m.C*Math.sin(M),drift+2*n*m.C*Math.cos(M),n*m.zmax*Math.cos(D)].map(x=>finite(x));
}
export function rmoeAt(m,n,t){
    mode(m);validateMeanMotion(n);finite(t);
    // @eq RMO-003 — Equation (114)
    return {...m,yc0:finite(m.yc0-1.5*n*m.xc*t),M0:m.M0===null?null:wrapPositive(finite(m.M0+n*t),TWO_PI),dM0:m.dM0===null?null:wrapPositive(finite(m.dM0+n*t),TWO_PI)};
}
export function driftRate(m,n,a){
    mode(m);validateMeanMotion(n);finite(a);if(!(a>0))throw new RangeError('Positive target radius required');
    // @eq RMO-004 — Equation (115)
    return {kmPerSec:finite(-1.5*n*m.xc),kmPerRev:finite(-3*Math.PI*m.xc),radPerRev:finite(-3*Math.PI*m.xc/a)};
}
function countCheck(count,min=1){if(!Number.isSafeInteger(count)||count<min||count>1000000)throw new RangeError('Invalid sample count');}
export function sampleCwTrajectory(m,n,t0,t1,count){
    countCheck(count);finite(t0);finite(t1);
    // @eq RMO-005 — Equation (116)
    return Array.from({length:count},(_,k)=>stateFromRmoe(m,n,count===1?t0:t0+(t1-t0)*k/(count-1)));
}
export function nmcLoop(m,count=120){
    mode(m);countCheck(count,3);
    // @eq RMO-006 — Equation (117) (drift frozen; geometric loop only)
    return Array.from({length:count+1},(_,k)=>{const q=2*Math.PI*k/count;return [m.xc-m.C*Math.cos((m.M0??0)+q),m.yc0+2*m.C*Math.sin((m.M0??0)+q),m.zmax*Math.sin((m.dM0??0)+q)];});
}
export function timeToPhase(now,target,n){
    validateMeanMotion(n);finite(now);finite(target);
    // @eq RMO-007 — Equation (118)
    return finite(wrapPositive(target-now,TWO_PI)/n);
}
export function rmoeBurnRules(n){
    validateMeanMotion(n);const sign=x=>{finite(x);return x<0?-1:1;};
    // @eq RMO-008 — Equation (119) (phase-specific course rules, not general targeting)
    return Object.freeze({recenter:dy=>finite(-n*finite(dy)/2),resize:(dC,s)=>finite(sign(s)*n*finite(dC)),raise:dx=>finite(n*finite(dx)/2),driftOverRevs:(dy,k)=>{finite(k);if(!(k>0))throw new RangeError('Positive revolution count required');return finite(-n*finite(dy)/(6*Math.PI*k));},crossTrack:(dz,s)=>finite(sign(s)*n*finite(dz))});
}
export function classifyRelativeMotion(m){
    mode(m);
    // @eq RMO-016 — Equation (127) (display classification tolerance, not physical zero)
    const eps=Math.max(.01,.002*Math.max(Math.abs(m.xc),m.C,m.zmax,1));
    const code=Number(Math.abs(m.xc)>eps)*4+Number(m.C>eps)*2+Number(m.zmax>eps);
    return {key:['perch','cross-track','stationary-nmc','nmc-cross-track','linear-drift','drifting-cross-track','drifting-nmc','corkscrew'][code],atTarget:code===0&&Math.abs(m.yc0)<=eps};
}
// Course element-difference approximation: circular target, nearby elliptic chase.
// COEs here use radians and semimajor axis, unlike the p-based general converter.
function coe(c,target=false){for(const k of ['a','e','i','raan','argp','nu'])finite(c[k]);if(!(c.a>0&&c.e>=0&&c.e<1&&c.i>=0&&c.i<=Math.PI)||target&&c.e>1e-10)throw new RangeError('Requires circular target and elliptic chase');return c;}
function meanFromTrue(c){return ellipticMeanFromTrue(c.nu,c.e);}
function trueFromMean(M,e){return wrapPositive(ellipticTrueFromEccentric(solveEllipticAnomaly(wrapSigned(M,TWO_PI),e),e),TWO_PI);}
function orbitAxes(c){const Q=pqwToEciMatrix(c.raan,c.i,c.argp+c.nu);return [0,1,2].map(j=>Q.map(row=>row[j]));}
function planeNormal(c){return pqwToEciMatrix(c.raan,c.i,0).map(row=>row[2]);}
export function rmoeFromCoes(target,chase,mu){
    coe(target,true);coe(chase);const a=target.a,n=circularMeanMotion(a,mu),i=target.i,u=target.argp+target.nu,M=meanFromTrue(chase),dO=wrapSigned(chase.raan-target.raan,TWO_PI),di=chase.i-i;
    // @eq RMO-011 — Equation (122)
    const xc=chase.a-a,C=chase.a*chase.e,yc0=a*wrapSigned(chase.argp+M-u+dO*Math.cos(i),TWO_PI);
    let z,w;
    // @eq RMO-012 — Equation (123)
    if(Math.abs(Math.sin(i))<.02){const [R,I,N]=orbitAxes(target),h=planeNormal(chase),hr=dot(h,R),hi=dot(h,I),s=Math.hypot(hr,hi),d=dot(h,N);if(d<=0)throw new RangeError('Course map requires nearby orbital planes');const f=s===0?1:Math.atan2(s,d)/s;z=-a*f*hr;w=-a*f*hi;}
    else{z=a*(di*Math.sin(u)-dO*Math.sin(i)*Math.cos(u));w=a*(di*Math.cos(u)+dO*Math.sin(i)*Math.sin(u));}
    const zmax=Math.hypot(z,w);return mode({xc,yc0,C,zmax,M0:C===0?null:wrapPositive(M,TWO_PI),dM0:phase(z,w,zmax),n});
}
export function coesFromRmoe(target,m){
    coe(target,true);mode(m);const a=target.a,i=target.i,u=target.argp+target.nu,ac=a+m.xc,e=m.C/ac,M=m.M0??0,D=m.dM0??0;
    if(!(ac>0&&e>=0&&e<1))throw new RangeError('Course map requires elliptic chase');
    const z=m.zmax*Math.sin(D),w=m.zmax*Math.cos(D);let ic,O;
    // @eq RMO-013 — Equation (124)
    if(Math.abs(Math.sin(i))<.02){const [R,I,N]=orbitAxes(target),th=m.zmax/a;if(th>=Math.PI/2)throw new RangeError('Course map requires nearby orbital planes');const h=add(scale(N,Math.cos(th)),scale(add(scale(R,Math.sin(D)),scale(I,Math.cos(D))),-Math.sin(th)));ic=Math.atan2(Math.hypot(h[0],h[1]),h[2]);O=Math.hypot(h[0],h[1])<1e-12?target.raan:Math.atan2(h[0],-h[1]);}
    else{ic=i+(z*Math.sin(u)+w*Math.cos(u))/a;O=target.raan+(w*Math.sin(u)-z*Math.cos(u))/(a*Math.sin(i));}
    const dO=wrapSigned(O-target.raan,TWO_PI);
    // @eq RMO-014 — Equation (125)
    return coe({a:ac,e,i:ic,raan:wrapPositive(O,TWO_PI),argp:wrapPositive(u+m.yc0/a-dO*Math.cos(i)-M,TWO_PI),nu:trueFromMean(M,e)});
}
export function boundaryTable(m,n){
    mode(m);validateMeanMotion(n);
    // @eq RMO-015 — Equation (126) (special phases of the modal solution)
    const drift=-1.5*n*m.xc;
    return {inPlane:[0,Math.PI/2,Math.PI,3*Math.PI/2].map(M=>({M,x:m.xc-m.C*Math.cos(M),y:m.yc0+2*m.C*Math.sin(M),vx:n*m.C*Math.sin(M),vy:drift+2*n*m.C*Math.cos(M)})),cross:[0,Math.PI/2,Math.PI,3*Math.PI/2].map(D=>({D,z:m.zmax*Math.sin(D),vz:n*m.zmax*Math.cos(D)}))};
}
/** Simple element differences (not the CW modal mapping). Signed angles in (-pi,pi]. */
export function coeDifference(target,chase){
    coe(target);coe(chase);
    // @eq RMO-017 — Equation (128)
    return {da:chase.a-target.a,de:chase.e-target.e,di:chase.i-target.i,draan:wrapSigned(chase.raan-target.raan,TWO_PI),dargp:wrapSigned(chase.argp-target.argp,TWO_PI),dnu:wrapSigned(chase.nu-target.nu,TWO_PI)};
}
export function coeFromDifference(target,d){
    coe(target);for(const k of ['da','de','di','draan','dargp','dnu'])finite(d[k]);
    // @eq RMO-018 — Equation (129)
    return coe({a:target.a+d.da,e:target.e+d.de,i:target.i+d.di,raan:wrapPositive(target.raan+d.draan,TWO_PI),argp:wrapPositive(target.argp+d.dargp,TWO_PI),nu:wrapPositive(target.nu+d.dnu,TWO_PI)});
}

/** Course chase-element characteristics, distinct from the state-based CW modes.
 * Circular target, elliptic chase; the plane-angle amplitude is a small-angle approximation.
 */
export function chaseOrbitCharacteristics(target,chase,mu){
    coe(target,true);coe(chase);const n=circularMeanMotion(target.a,mu);
    const theta=orbitalPlaneAngle(target,chase);
    // @eq NMC-001 — Equation (160)

    return {xc:finite(chase.a-target.a),C:finite(chase.a*chase.e),theta,zmax:finite(chase.a*theta),n,approximation:'circular-reference-small-separation'};
}
/** Advance to the next occurrence of an in-plane or cross-track phase. Radians. */
export function nextNmcPhase(m,n,target,{axis='in-plane',strictFuture=false}={}){
    mode(m);validateMeanMotion(n);finite(target);
    if(!['in-plane','cross-track'].includes(axis)||typeof strictFuture!=='boolean')throw new RangeError('Invalid phase options');
    const now=axis==='in-plane'?m.M0:m.dM0,amp=axis==='in-plane'?m.C:m.zmax;
    if(amp===0||now===null)return {status:'undefined-phase',time:null};
    // @eq NMC-002 — Equation (161)
    const d=wrapPositive(target-now,TWO_PI),same=Math.min(d,TWO_PI-d)<=16*Number.EPSILON*TWO_PI;
    const time=finite((same?(strictFuture?TWO_PI:0):d)/n);
    return {status:'ok',time,mode:rmoeAt(m,n,time),state:stateFromRmoe(m,n,time)};
}
import {norm,cross} from '../foundations/vectors.mjs';

/** Angle between two orbit normals, radians. Does not require circular reference. */
export function orbitalPlaneAngle(target,chase){
    for(const c of [target,chase]){finite(c.i);finite(c.raan);if(c.i<0||c.i>Math.PI)throw new RangeError('Physical inclination required');}
    const ht=planeNormal(target),hc=planeNormal(chase);
    // @eq NMC-001 — Equation (160)
    return Math.atan2(norm(cross(ht,hc)),dot(ht,hc));
}
