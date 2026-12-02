// Mass in kg, specific impulse in seconds, g0 in m/s², delta-v in km/s.
import {finite} from '../foundations/vectors.mjs';
function positive(x,name){finite(x,name);if(!(x>0))throw new RangeError(`${name} must be positive`);return x;}
export function rocketDeltaV(m0,mf,isp,g0){
    positive(m0,'initial mass');positive(mf,'final mass');positive(isp,'specific impulse');positive(g0,'reference gravity');
    if(mf>m0)throw new RangeError('Final mass exceeds initial mass');
    // @eq PRP-001 — Equation (157)
    return finite(isp*g0/1000*((mf>m0/2?Math.log1p((m0-mf)/mf):Math.log(m0)-Math.log(mf))));
}
export function impulsePropellant(m0,dv,isp,g0,dryMass){
    positive(m0,'initial mass');positive(isp,'specific impulse');positive(g0,'reference gravity');positive(dryMass,'dry mass');finite(dv);
    if(dv<0||dryMass>m0)throw new RangeError('Invalid impulse or mass budget');
    // @eq PRP-002 — Equation (158)
    const q=finite(1000*dv/(isp*g0)),used=finite(-m0*Math.expm1(-q)),mf=m0*Math.exp(-q);
    const feasible=dv<=rocketDeltaV(m0,dryMass,isp,g0);
    return {feasible,used,finalMass:mf,remainingPropellant:mf-dryMass};
}
export function constantThrustEstimate(m0,mf,isp,g0,thrust){
    rocketDeltaV(m0,mf,isp,g0);positive(thrust,'thrust');
    // @eq PRP-003 — Equation (159)
    const flow=finite(thrust/(isp*g0));
    return {massFlow:flow,duration:finite((m0-mf)/flow),initialAcceleration:finite(thrust/m0/1000),finalAcceleration:finite(thrust/mf/1000)};
}

/** Ideal rocket mass ratio, dimensionless; dv [km/s], isp [s], g0 [m/s²]. */
export function rocketMassRatio(dv,isp,g0){
    finite(dv);positive(isp,'specific impulse');positive(g0,'reference gravity');
    if(dv<0)throw new RangeError('Delta-v magnitude cannot be negative');
    // @eq EDU-008 — Equation (201)
    return finite(Math.exp(1000*dv/(isp*g0)));
}
/** Ideal final mass [kg]; no feasibility claim for an unspecified dry mass. */
export function rocketFinalMass(m0,dv,isp,g0){
    positive(m0,'initial mass');
    // @eq EDU-008 — Equation (201)
    finite(dv);positive(isp,'specific impulse');positive(g0,'reference gravity');
    if(dv<0)throw new RangeError('Delta-v magnitude cannot be negative');
    // Evaluate reciprocal ratio directly rather than overflow exp(+q).
    return positive(m0*Math.exp(-1000*dv/(isp*g0)),'final mass');
}
/** Ideal initial mass [kg] required for final mass mf [kg]. */
export function rocketInitialMass(mf,dv,isp,g0){
    positive(mf,'final mass');
    // @eq EDU-008 — Equation (201)
    return finite(mf*rocketMassRatio(dv,isp,g0));
}
/** Required positive specific impulse [s] for prescribed positive dv [km/s]. */
export function rocketSpecificImpulse(m0,mf,dv,g0){
    positive(m0,'initial mass');positive(mf,'final mass');positive(dv,'delta-v');positive(g0,'reference gravity');
    if(!(m0>mf))throw new RangeError('Initial mass must exceed final mass');
    // @eq EDU-008 — Equation (201)
    return positive(1000*dv/(g0*(mf>m0/2?Math.log1p((m0-mf)/mf):Math.log(m0)-Math.log(mf))),'specific impulse');
}
/** Acceleration at the stated mass [km/s²], thrust [N], mass [kg]. */
export function thrustAcceleration(thrust,mass){
    positive(thrust,'thrust');positive(mass,'mass');
    // @eq EDU-009 — Equation (E5)
    return finite(thrust/mass/1000);
}
/** Course constant-ignition-acceleration duration [s], NOT mass-flow duration. */
export function ignitionBurnDuration(dv,thrust,mass){
    finite(dv);if(dv<0)throw new RangeError('Delta-v magnitude cannot be negative');
    // @eq EDU-009 — Equation (E5)
    return finite(dv/thrustAcceleration(thrust,mass));
}
/** Course constant-ignition-acceleration thrust [N], NOT a finite-thrust solution. */
export function ignitionThrust(dv,duration,mass){
    finite(dv);positive(duration,'duration');positive(mass,'mass');
    if(dv<0)throw new RangeError('Delta-v magnitude cannot be negative');
    // @eq EDU-009 — Equation (E5)
    return finite(1000*dv/duration*mass);
}
