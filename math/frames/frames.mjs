// Right-handed active rotations, row-major matrices acting on columns.
import {finite, norm, unit, cross, dot, scale, subtract, add, matVec, matMul, transpose, determinant} from '../foundations/vectors.mjs';
import {earthRotation} from '../time/time.mjs';
export function rotationX(a) {
    const c=Math.cos(finite(a)),s=Math.sin(a);
    // @eq FRM-004 — Equation (29)
    return [[1,0,0],[0,c,-s],[0,s,c]];
}
export function rotationY(a) {
    const c=Math.cos(finite(a)),s=Math.sin(a);
    // @eq FRM-004 — Equation (29)
    return [[c,0,s],[0,1,0],[-s,0,c]];
}
export function rotationZ(a) {
    const c=Math.cos(finite(a)),s=Math.sin(a);
    // @eq FRM-004 — Equation (29)
    return [[c,-s,0],[s,c,0],[0,0,1]];
}
/** PQW to inertial, angles in radians; P toward periapsis, W along h. */
export function pqwToEciMatrix(raan,i,argp) {
    // @eq FRM-005 — Equation (30)
    return matMul(matMul(rotationZ(raan),rotationX(i)),rotationZ(argp));
}
/** Inertial to rotating state. Q maps inertial components to rotating components;
 * omega is angular velocity of rotating frame, expressed in rotating axes [rad/s].
 * Q must be a proper orthogonal matrix supplied by a frame constructor. */
export function validateRotation(Q) {
    // @eq FRM-013 — Equation (49)
    const G=matMul(Q,transpose(Q));
    if(G.some((row,i)=>row.some((x,j)=>Math.abs(x-(i===j?1:0))>1e-12))||Math.abs(determinant(Q)-1)>1e-12) throw new RangeError('Expected proper orthogonal rotation');
    return Q;
}
export function rotatingState(r,v,Q,omega) {
    validateRotation(Q);
    // @eq FRM-006 — Equation (31)
    const p=matVec(Q,r);
    return {r:p,v:subtract(matVec(Q,v),cross(omega,p))};
}
export function inertialState(r,v,Q,omega) {
    validateRotation(Q);
    // @eq FRM-007 — Equation (32)
    const QT=transpose(Q);
    return {r:matVec(QT,r),v:matVec(QT,add(v,cross(omega,r)))};
}
/** Earth-fixed axes from GMST only; common origin at Earth center. */
export function earthFrame(epoch,dut1=0) {
    const {theta,rate}=earthRotation(epoch,dut1);
    // @eq FRM-008 — Equation (33)
    return {Q:rotationZ(-theta),omega:[0,0,rate],theta};
}
export function eciToEcef(r,v,epoch,dut1=0) {
    const {Q,omega}=earthFrame(epoch,dut1); return rotatingState(r,v,Q,omega);
}
export function ecefToEci(r,v,epoch,dut1=0) {
    const {Q,omega}=earthFrame(epoch,dut1); return inertialState(r,v,Q,omega);
}
/** Target-centered RIC axes. Reject unresolved orbit-plane direction. */
export function ricBasis(r,v) {
    const R=norm(r),V=norm(v);
    if (!(R>0&&V>0)) throw new RangeError('RIC requires nonzero position and velocity');
    const er=unit(r), hv=cross(er,unit(v));
    if(norm(hv)<=32*Number.EPSILON) throw new RangeError('RIC plane undefined or numerically unresolved');
    // @eq FRM-009 — Equation (34)
    const ei=unit(cross(unit(hv),er)),ec=unit(cross(er,ei));
    return [er,ei,ec];
}
/** Instantaneous RIC angular velocity, including plane rotation. a is actual target acceleration. */
export function ricFrame(r,v,a) {
    const Q=ricBasis(r,v),R=norm(r),vt=dot(v,Q[1]);
    // @eq FRM-010 — Equation (35)
    const omega=[finite(dot(a,Q[2])/vt),0,finite(vt/R)];
    return {Q,omega};
}
export function relativeRic(target,chase) {
    const {Q,omega}=ricFrame(target.r,target.v,target.a);
    // @eq FRM-011 — Equation (36)
    return rotatingState(subtract(chase.r,target.r),subtract(chase.v,target.v),Q,omega);
}
export function chaseFromRic(target,rho,rhoDot) {
    const {Q,omega}=ricFrame(target.r,target.v,target.a);
    // @eq FRM-012 — Equation (37)
    const d=inertialState(rho,rhoDot,Q,omega);
    return {r:add(target.r,d.r),v:add(target.v,d.v)};
}

/** Perifocal basis columns and ascending-node direction in inertial axes. */
export function perifocalBasis(raan,i,argp){
    const A=pqwToEciMatrix(raan,i,argp),[P,Q,W]=transpose(A);
    return {P,Q,W,n:[Math.cos(raan),Math.sin(raan),0]};
}
/** Map two in-plane components through an explicitly supplied basis. */
export function inPlaneVector(P,Q,u,v){return add(scale(P,u),scale(Q,v));}
/** Circular-orbit position/direction from argument of latitude (km/rad). */
export function circularOrbitGeometry(radius,i,raan,u){
    if(!(finite(radius)>0)||finite(i)<0||i>Math.PI)throw new RangeError('Positive radius and physical inclination required');finite(u);const {P,Q,W}=perifocalBasis(raan,i,0);
    return {r:inPlaneVector(P,Q,radius*Math.cos(u),radius*Math.sin(u)),direction:inPlaneVector(P,Q,-Math.sin(u),Math.cos(u)),normal:W};
}
