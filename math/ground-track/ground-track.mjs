// Earth-centered ground tracks; radial projection (geocentric, not geodetic).
import {finite,norm,unit,matVec,wrapPositive,wrapPi,TWO_PI} from '../foundations/vectors.mjs';
import {earthFrame,rotationZ} from '../frames/frames.mjs';
import {advanceUniformAngle} from '../time/time.mjs';

import {validateMu} from '../foundations/constants/profiles.mjs';
import {ellipticMeanFromTrue} from '../propagation/kepler.mjs';
import {createPropagationService} from '../propagation/propagate.mjs';

/** Earth-fixed direction and spherical sub-satellite coordinates, radians. */
export function groundTrackPoint(r,epoch,{dut1=0,rotationAngle}={}) {
    const Q=rotationAngle===undefined?earthFrame(epoch,dut1).Q:rotationZ(-finite(rotationAngle));
    const u=matVec(Q,unit(r));
    // @eq GND-001 — Equation (170)
    const horizontal=Math.hypot(u[0],u[1]);
    const latitude=Math.atan2(u[2],horizontal),longitude=horizontal<=32*Number.EPSILON?null:wrapPi(Math.atan2(u[1],u[0]));
    return {unitEcef:u,latitude,longitude,radius:norm(r)};
}
/** Constant-rate educational Earth model; angle at reference elapsed time zero. */
export function uniformEarthAngle(theta0,omega,t){
    // @eq GND-002 — Equation (171)
    return wrapPositive(advanceUniformAngle(theta0,omega,t),TWO_PI);
}
/** Elliptical orbit time since most recent ascending node, plus future node times. */
export function groundTrackNodes({a,e,i,argp,nu},mu){
    validateMu(mu);for(const x of [a,e,i,argp,nu])finite(x);
    if(!(a>0)||e<0||e>=1||i<0||i>Math.PI)throw new RangeError('Expected an ellipse and physical inclination');
    if(Math.abs(Math.sin(i))<=32*Number.EPSILON)return {defined:false,reason:'equatorial'};
    // @eq GND-003 — Equation (172)
    const M=f=>ellipticMeanFromTrue(f,e);
    const n=Math.sqrt(mu/a)/a,P=TWO_PI/n,cur=M(nu),up=M(-argp),down=M(Math.PI-argp);
    const elapsed=wrapPositive(cur-up,TWO_PI)/n;
    return {defined:true,period:P,sinceAscending:elapsed,nextAscending:P-elapsed,nextDescending:(wrapPositive(down-cur,TWO_PI)||TWO_PI)/n,
        ascendingRadius:a*(1-e)*(1+e)/(1+e*Math.cos(argp)),descendingRadius:a*(1-e)*(1+e)/(1-e*Math.cos(argp))};
}
/** Longitude shift after one unperturbed period, signed unwrapped radians. */
export function groundTrackLongitudeShift(period,omega){
    if(!(finite(period)>0))throw new RangeError('Positive period required');
    // @eq GND-004 — Equation (173)
    return finite(-finite(omega)*period);
}
/** Explicit time sequence; stop rather than label a stale state at a new time. */
export function sampleGroundTrack(initial,times,options,{uniformRotation}={}){
    if(!Array.isArray(times)||times.length>20000)throw new RangeError('Expected at most 20000 sample times');
    times.forEach(t=>finite(t));const service=createPropagationService(initial,options),out=[];
    for(const t of times){const state=service.stateAt(t);if(state.status!=='ok')return {status:'stopped',samples:out,stop:state.stop,lastState:state};
        const rotationAngle=uniformRotation===undefined?undefined:uniformEarthAngle(uniformRotation.theta0,uniformRotation.omega,t);
        out.push({t,epochMs:state.epochMs,r:state.r,v:state.v,...groundTrackPoint(state.r,state.epochMs,{dut1:options.dut1,rotationAngle})});}
    return {status:'ok',samples:out,stop:null};
}

/** Course inverse: elapsed pericenter-to-90° time [s] and period [s].
 * Restrict to a stated elliptic bracket, preserving the exercise's 60 bisections. */
export function eccentricityFromQuarterAnomalyTime(elapsed,period,maxE=.95){
    finite(elapsed);finite(period);finite(maxE);if(!(elapsed>0&&period>0&&maxE>0&&maxE<1))throw new RangeError('Invalid quarter-anomaly time or eccentricity bracket');
    // @eq EDU-006 — Equation (200)
    const f=e=>ellipticMeanFromTrue(Math.PI/2,e)/TWO_PI*period;
    const lowTime=f(maxE),highTime=f(0),tol=1e-10*period; // tolerate independently rounded endpoint times
    if(elapsed<lowTime-tol||elapsed>highTime+tol)throw new RangeError('Quarter-anomaly time outside eccentricity bracket');
    if(elapsed<=lowTime)return maxE;if(elapsed>=highTime)return 0;
    let low=0,high=maxE;for(let k=0;k<60;k++){const mid=(low+high)/2;if(f(mid)>elapsed)low=mid;else high=mid;}
    return (low+high)/2;
}
