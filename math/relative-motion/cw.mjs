// Circular-reference, first-order relative dynamics. State [R,I,C,Rdot,Idot,Cdot], km and km/s.
import {finite,vector3,matVec,add,subtract} from '../foundations/vectors.mjs';
import {validateMu} from '../foundations/constants/profiles.mjs';
export function relativeState6(state){
    if(!Array.isArray(state)||state.length!==6)throw new TypeError('Expected six relative state components');
    Array.from(state).forEach(x=>finite(x));return state;
}
export function validateMeanMotion(n){finite(n);if(!(n>0))throw new RangeError('CW requires positive circular mean motion');return n;}
export function circularMeanMotion(a,mu){
    validateMu(mu);finite(a);if(!(a>0))throw new RangeError('CW requires positive reference radius');
    // @eq CW-001 — Equation (95)
    return validateMeanMotion(Math.sqrt(mu/a)/a);
}
/** Differential equation of the CW approximation (not a nonlinear force model). */
export function cwDerivative(state,n){
    relativeState6(state);validateMeanMotion(n);const [x,y,z,u,v,w]=state;
    // @eq CW-002 — Equation (96)
    return [u,v,w,3*n*n*x+2*n*v,-2*n*u,-n*n*z].map(x=>finite(x));
}
/** Four 3x3 blocks of the six-dimensional state transition matrix. */
export function cwStm(n,t){
    validateMeanMotion(n);finite(t);const q=finite(n*t),s=Math.sin(q),c=Math.cos(q),d=2*Math.sin(q/2)**2;
    // @eq CW-003 — Equation (97) (stable evaluation of 1-cos(q) and sin(q)-q)
    const smq=Math.abs(q)<0.01?q**3*(-1/6+q*q*(1/120-q*q/5040)):s-q;
    // @eq CW-004 — Equation (98)
    const rr=[[1+3*d,0,0],[6*smq,1,0],[0,0,c]];
    const rv=[[s/n,2*d/n,0],[-2*d/n,(q+4*smq)/n,0],[0,0,s/n]];
    // @eq CW-005 — Equation (99)
    const vr=[[3*n*s,0,0],[-6*n*d,0,0],[0,0,-n*s]];
    const vv=[[c,2*s,0],[-2*s,1-4*d,0],[0,0,c]];
    for(const m of [rr,rv,vr,vv])for(const row of m)row.forEach(x=>finite(x));return {rr,rv,vr,vv};
}
export function cwPropagate(state,n,t){
    relativeState6(state);const {rr,rv,vr,vv}=cwStm(n,t),r=state.slice(0,3),v=state.slice(3);
    // @eq CW-006 — Equation (100)
    return [...add(matVec(rr,r),matVec(rv,v)),...add(matVec(vr,r),matVec(vv,v))];
}
/** Endpoint position targeting; distinguishes singular/underdetermined from unique.
 * Near singular in-plane blocks are deliberately not inverted. No pseudoinverse.
 */
export function cwTransferVelocity(r0,r1,n,t,{singularTol=1e-10,positionTol=1e-9}={}){
    vector3(r0);vector3(r1);finite(singularTol);finite(positionTol);
    if(!(singularTol>0&&singularTol<1&&positionTol>=0))throw new RangeError('Invalid targeting tolerances');
    const {rr,rv}=cwStm(n,t);
    // @eq CW-007 — Equation (101)
    const b=subtract(r1,matVec(rr,r0)),a=rv[0][0]*n,c=rv[1][0]*n,d=rv[1][1]*n,g=rv[0][1]*n;
    const m=Math.max(Math.abs(a),Math.abs(c),Math.abs(d),Math.abs(g));
    // @eq CW-008 — Equation (102)
    const det=m===0?0:(a/m)*(d/m)-(g/m)*(c/m);
    if(Math.abs(det)<=singularTol)return {status:'singular-in-plane',v:null};
    const u=finite(n*((d/m)*b[0]-(g/m)*b[1])/det/m),v=finite(n*((a/m)*b[1]-(c/m)*b[0])/det/m);
    const sz=rv[2][2]*n;
    if(Math.abs(sz)<=singularTol){if(Math.abs(b[2])>positionTol)return {status:'unreachable-cross-track',v:null};return {status:'nonunique-cross-track',v:[u,v,0]};}
    return {status:'unique',v:[u,v,finite(n*b[2]/sz)]};
}
export function applyRelativeBurn(state,dv){
    relativeState6(state);vector3(dv);
    // @eq CW-009 — Equation (103)
    return [...state.slice(0,3),...add(state.slice(3),dv)];
}
