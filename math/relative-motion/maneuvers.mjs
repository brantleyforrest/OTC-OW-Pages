// CW maneuver plans: rectilinear RIC, ideal circular reference; no physical safety guarantee.
import {finite,vector3,norm,subtract,add,TWO_PI} from '../foundations/vectors.mjs';
import {relativeState6,validateMeanMotion,cwPropagate,cwTransferVelocity,applyRelativeBurn} from './cw.mjs';
import {rmoeFromState,stateFromRmoe} from './rmoe.mjs';
import {createPropagationService} from '../propagation/propagate.mjs';
import {executeManeuvers} from '../maneuvers/maneuvers.mjs';
import {relativeRic} from '../frames/frames.mjs';
function duration(t){finite(t);if(!(t>0))throw new RangeError('Positive coast duration required');return t;}
/** Plan coast to one position, optionally matching arrival velocity with a second impulse. */
export function planCwLeg(state,destination,n,t,{arrivalVelocity=null,positionTolerance=1e-8,singularTol=1e-10}={}){
    relativeState6(state);vector3(destination);duration(t);validateMeanMotion(n);finite(positionTolerance);if(positionTolerance<0)throw new RangeError('Invalid tolerance');if(arrivalVelocity!==null)vector3(arrivalVelocity);
    const sol=cwTransferVelocity(state.slice(0,3),destination,n,t,{singularTol,positionTol:positionTolerance});
    if(sol.status!=='unique')return {status:sol.status};
    // @eq RMV-001 — Equation (150)
    const departureDv=subtract(sol.v,state.slice(3)),depart=applyRelativeBurn(state,departureDv),arrive=cwPropagate(depart,n,t);
    const error=norm(subtract(arrive.slice(0,3),destination));if(error>positionTolerance)return {status:'endpoint-residual',error};
    const arrivalDv=arrivalVelocity===null?[0,0,0]:subtract(arrivalVelocity,arrive.slice(3)),after=applyRelativeBurn(arrive,arrivalDv);
    return {status:'planned',depart,arrive,after,departureDv,arrivalDv,error,totalDv:norm(departureDv)+norm(arrivalDv),time:t};
}
/** Ordered waypoints with positive coast durations. Return achieved, not prescribed positions. */
export function planCwWaypoints(initial,waypoints,n,{arrivalVelocity=null,...options}={}){
    relativeState6(initial);validateMeanMotion(n);if(!Array.isArray(waypoints)||!waypoints.length)throw new RangeError('Waypoints required');
    let state=initial.slice(),time=0,totalDv=0;const legs=[],burns=[];
    for(let i=0;i<waypoints.length;i++){
        const w=waypoints[i],leg=planCwLeg(state,w.r,n,w.dt,{...options,arrivalVelocity:i===waypoints.length-1?arrivalVelocity:null});
        if(leg.status!=='planned')return {status:leg.status,failedLeg:i,state,time,totalDv,legs,burns};
        // @eq RMV-002 — Equation (151)
        burns.push({t:time,dv:leg.departureDv});time=finite(time+w.dt);state=leg.after;totalDv=finite(totalDv+leg.totalDv);legs.push(leg);
        if(i===waypoints.length-1&&arrivalVelocity!==null)burns.push({t:time,dv:leg.arrivalDv});
    }return {status:'planned',state,time,totalDv,legs,burns};
}
/** Enter a requested CW modal orbit by one impulse only if positions coincide. */
export function planRmoeImpulse(state,desired,n,{positionTolerance=1e-9}={}){
    relativeState6(state);finite(positionTolerance);if(positionTolerance<0)throw new RangeError('Invalid tolerance');const wanted=stateFromRmoe(desired,n);
    if(norm(subtract(state.slice(0,3),wanted.slice(0,3)))>positionTolerance)return {status:'position-mismatch'};
    // @eq RMV-003 — Equation (152)
    const dv=subtract(wanted.slice(3),state.slice(3)),after=applyRelativeBurn(state,dv);
    return {status:'planned',dv,after,rmoe:rmoeFromState(after,n)};
}
/** Periodic waypoint polygon. Costs include the closing burn, not entry into the orbit. */
export function periodicCwWaypoints(points,durations,n,options={}){
    validateMeanMotion(n);if(options.arrivalVelocity!=null)throw new RangeError("Periodic path determines its own arrival velocity");if(!Array.isArray(points)||!points.length||points.length!==durations.length)throw new RangeError('Invalid periodic path');
    const last=points.length-1,entry=planCwLeg([...points[last],0,0,0],points[0],n,durations[last],options);
    if(entry.status!=='planned')return entry;
    const w=points.map((_,i)=>({r:points[(i+1)%points.length],dt:durations[i]}));
    const plan=planCwWaypoints(entry.arrive,w,n,options);
    // @eq RMV-004 — Equation (153)
    if(plan.status==='planned')plan.closureError=norm(subtract(plan.state.slice(3),entry.arrive.slice(3)));
    return plan;
}
export function forcedCwCircle(radius,count,lapTime,n,options={}){
    duration(radius);duration(lapTime);if(!Number.isSafeInteger(count)||count<3||count>10000)throw new RangeError('Invalid waypoint count');
    // @eq RMV-005 — Equation (154)
    const pts=Array.from({length:count},(_,k)=>[-radius*Math.cos(TWO_PI*k/count),radius*Math.sin(TWO_PI*k/count),0]);
    return periodicCwWaypoints(pts,Array(count).fill(lapTime/count),n,options);
}
export function teardropCwHold(r,cycle,n,options={}){
    // @eq RMV-006 — Equation (155)
    return periodicCwWaypoints([r],[cycle],n,options);
}
/** Execute target-RIC impulses against independently propagated target and chase.
 * Burn times absolute on common elapsed-time axis, not relative to the plan start. */
export function executeRelativeManeuvers(target,chase,burns,endTime,targetOptions,chaseOptions=targetOptions,executionOptions={}){
    if((target.t??0)!==(chase.t??0)||targetOptions.mu!==chaseOptions.mu)throw new RangeError('Common initial time and central body required');
    const ts=createPropagationService(target,targetOptions),cs=createPropagationService(chase,chaseOptions),t0=target.t??0;
    if(ts.stateAt(t0).epochMs!==cs.stateAt(t0).epochMs)throw new RangeError('Common epoch required');
    if(!Array.isArray(burns)||!Number.isFinite(endTime)||endTime<t0)throw new RangeError('Invalid execution timeline');
    let previous=t0;for(const b of burns){vector3(b.dv);finite(b.t);if(b.t<previous||b.t>endTime)throw new RangeError('Burns must be ordered within execution interval');previous=b.t;}
    const commands=[];for(const b of burns){const ref=ts.stateAt(b.t,{sampled:false});if(ref.status!=='ok')return {status:'target-unavailable',target:ref};commands.push({t:b.t,dv:b.dv,frame:'RIC',reference:ref});}
    // @eq RMV-007 — Equation (156)
    const executed=executeManeuvers(chase,commands,endTime,chaseOptions,executionOptions),T=ts.stateAt(executed.state.t,{sampled:false});
    if(T.status!=='ok'||executed.status!=='ok')return {status:executed.status==='ok'?'target-unavailable':executed.status,target:T,executed};
    const rel=relativeRic(T,executed.state);return {status:'ok',target:T,executed,relative:[...rel.r,...rel.v]};
}

import {nextNmcPhase,sampleCwTrajectory} from './rmoe.mjs';
import {applyImpulse} from '../maneuvers/maneuvers.mjs';
import {relativeAt} from './exact.mjs';
/** Signed impulse along one target RIC axis, km/s. */
export function axisDeltaV(axis,dv){
    finite(dv);const k=['R','I','C'].indexOf(axis);if(k<0)throw new RangeError('Expected R, I or C');
    // @eq NMC-003 — Equation (162)
    return [0,1,2].map(i=>i===k?dv:0);
}
export function applyAxisBurn(state,axis,dv,n){
    validateMeanMotion(n);const command=axisDeltaV(axis,dv),after=applyRelativeBurn(state,command);
    return {dv:command,before:state.slice(),after,beforeRmoe:rmoeFromState(state,n),afterRmoe:rmoeFromState(after,n)};
}
/** CW prediction before/after a burn. Sample both from the same burn epoch, including drift. */
export function planBurnAtTime(state,n,time,dv,{duration:span=TWO_PI/n,count=241}={}){
    relativeState6(state);validateMeanMotion(n);finite(time);finite(span);vector3(dv);
    if(time<0||span<0||!Number.isSafeInteger(count)||count<2||count>100000)throw new RangeError('Invalid burn preview timeline');
    // @eq NMC-004 — Equation (163)
    const before=cwPropagate(state,n,time),after=applyRelativeBurn(before,dv),pre=rmoeFromState(before,n),post=rmoeFromState(after,n);
    const times=Array.from({length:count},(_,k)=>finite(time+span*k/(count-1)));
    const unburned=sampleCwTrajectory(pre,n,0,span,count),burned=sampleCwTrajectory(post,n,0,span,count);
    unburned[0]=before.slice();burned[0]=after.slice();
    // Both arrays are elapsed-time samples, not the drift-frozen geometric loop.
    return {status:'planned',model:'cw',time,dv:dv.slice(),before,after,beforeRmoe:pre,afterRmoe:post,times,unburned,burned};
}
export function planBurnAtPhase(state,n,phase,dv,{axis='in-plane',strictFuture=false,...options}={}){
    const next=nextNmcPhase(rmoeFromState(state,n),n,phase,{axis,strictFuture});
    if(next.status!=='ok')return next;
    return planBurnAtTime(state,n,next.time,dv,options);
}
/** Exact CW modal constraints at one burn epoch. Unspecified centers default to the
 * pre-burn value unless a requested phase/amplitude requires the center to change.
 * With amplitude only, retain radial center and choose the closest radial velocity.
 * Cross-track amplitude chooses the closest cross-track velocity. No global optimization.
 */
export function planNmcChange(state,n,desired,{positionTolerance=1e-8,maxDeltaV=Infinity}={}){
    relativeState6(state);validateMeanMotion(n);finite(positionTolerance);
    if(positionTolerance<0||!(typeof maxDeltaV==='number'&&maxDeltaV>=0)||!desired||typeof desired!=='object'||Array.isArray(desired))throw new RangeError('Invalid targeting constraints');
    const keys=['xc','yc0','C','zmax','M0','dM0'];
    for(const k of Object.keys(desired)){if(!keys.includes(k))throw new RangeError('Unknown modal constraint');if(!(['M0','dM0'].includes(k)&&desired[k]===null))finite(desired[k]);}
    if(desired.C<0||desired.zmax<0)throw new RangeError('Negative amplitude');
    const [x,y,z,u,v,w]=state,m=rmoeFromState(state,n),tol=positionTolerance;
    let xc=desired.xc??m.xc,B=desired.yc0===undefined?u/n:(y-desired.yc0)/2,W=w/n;
    const near=(a,b)=>Math.abs(a-b)<=tol;
    const closest=(q,old)=>Math.abs(q-old)<=Math.abs(-q-old)?q:-q;
    const incompatible=()=>({status:'position-mismatch'});
    // @eq NMC-005 — Equation (164): A=xc-x, B=xdot/n; phase or amplitude constraints.
    if(desired.M0!=null){
        const C=desired.C??m.C;if(C===0)return {status:'undefined-phase'};
        const xx=x+C*Math.cos(desired.M0),bb=C*Math.sin(desired.M0);
        if(desired.xc!==undefined&&!near(xc,xx)||desired.yc0!==undefined&&!near(B,bb))return incompatible();
        xc=xx;B=bb;
    }else if(desired.C!==undefined){
        const C=desired.C,A=xc-x;
        if(desired.yc0!==undefined){if(!near(Math.hypot(A,B),C))return incompatible();}
        else{if(Math.abs(A)>C+tol)return incompatible();const q=Math.min(Math.abs(A),C);B=closest(Math.sqrt(C-q)*Math.sqrt(C+q),u/n);}
    }
    // @eq NMC-006 — Equation (165): Z=z, W=zdot/n; cross-track constraints.
    if(desired.dM0!=null){
        const Z=desired.zmax??m.zmax;if(Z===0)return {status:'undefined-phase'};
        if(!near(z,Z*Math.sin(desired.dM0)))return incompatible();W=Z*Math.cos(desired.dM0);
    }else if(desired.zmax!==undefined){
        const Z=desired.zmax;if(Math.abs(z)>Z+tol)return incompatible();const q=Math.min(Math.abs(z),Z);W=closest(Math.sqrt(Z-q)*Math.sqrt(Z+q),w/n);
    }
    // @eq NMC-007 — Equation (166): recover velocity, then apply the exact CW impulse.
    const dv=[n*B-u,n*(xc-4*x)/2-v,n*W-w].map(finite),cost=norm(dv);
    if(cost>maxDeltaV)return {status:'impulse-budget',requiredDeltaV:cost};
    const after=applyRelativeBurn(state,dv),achieved=rmoeFromState(after,n);
    // Check requested modal quantities in distance units, including phase-vector residuals.
    for(const k of ['xc','yc0','C','zmax'])if(desired[k]!==undefined&&!near(achieved[k],desired[k]))return {status:'target-residual',achieved};
    for(const [k,a] of [['M0','C'],['dM0','zmax']])if(desired[k]!==undefined){
        if(desired[k]===null?achieved[a]>tol:achieved[k]===null||2*achieved[a]*Math.abs(Math.sin((achieved[k]-desired[k])/2))>tol)return {status:'target-residual',achieved};
    }
    return {status:'planned',dv,totalDv:cost,before:state.slice(),after,beforeRmoe:m,afterRmoe:achieved};
}
/** Plan planar R/V-axis hop with specified duration. At a singular cross-track block,
 * zero departure cross-track velocity selects one solution if both endpoints are planar.
 * Arrival velocity defaults to zero, which is not a stationary radial perch in CW.
 */
function planBarHop(state,distance,n,time,axis,{arrivalVelocity=[0,0,0],positionTolerance=1e-8,singularTol=1e-10}={}){
    relativeState6(state);finite(distance);duration(time);validateMeanMotion(n);finite(positionTolerance);
    if(positionTolerance<0)throw new RangeError('Invalid position tolerance');if(arrivalVelocity!==null)vector3(arrivalVelocity);
    const k=axis==='R'?0:1,dest=[0,0,0];dest[k]=distance;
    if(state.slice(0,3).some((p,i)=>i!==k&&Math.abs(p)>positionTolerance))return {status:'start-off-axis'};
    const sol=cwTransferVelocity(state.slice(0,3),dest,n,time,{singularTol,positionTol:positionTolerance});
    const constrained=sol.status==='nonunique-cross-track'&&state[2]===0;
    if(sol.status!=='unique'&&!constrained)return {status:sol.status};
    // @eq NMC-008 — Equation (167): planar constraint and endpoint verification.
    const departureDv=subtract(sol.v,state.slice(3)),depart=applyRelativeBurn(state,departureDv),arrive=cwPropagate(depart,n,time);
    const error=norm(subtract(arrive.slice(0,3),dest));if(error>positionTolerance)return {status:'endpoint-residual',error};
    const arrivalDv=arrivalVelocity===null?[0,0,0]:subtract(arrivalVelocity,arrive.slice(3)),after=applyRelativeBurn(arrive,arrivalDv);
    return {status:'planned',axis,constrained,depart,arrive,after,departureDv,arrivalDv,error,totalDv:norm(departureDv)+norm(arrivalDv),time,burns:[{t:0,dv:departureDv},...(arrivalVelocity===null?[]:[{t:time,dv:arrivalDv}])]};
}
export function planRBarHop(state,distance,n,time,options){return planBarHop(state,distance,n,time,'R',options);}
export function planVBarHop(state,distance,n,time,options){return planBarHop(state,distance,n,time,'I',options);}
/** Exact inertial orbit comparison for a timed target-RIC impulse. No CW linearization.
 * Both initial states share a time, epoch and mu; time is absolute elapsed seconds.
 */
export function previewRelativeImpulse(target,chase,time,dv,targetOptions,chaseOptions=targetOptions,{duration:span=0,count=121}={}){
    vector3(dv);finite(time);finite(span);
    if(span<0||!Number.isSafeInteger(count)||count<2||count>10000)throw new RangeError('Invalid nonlinear preview timeline');
    if((target.t??0)!==(chase.t??0)||time<(target.t??0)||targetOptions.mu!==chaseOptions.mu)throw new RangeError('Common time and central body required');
    const ts=createPropagationService(target,targetOptions),cs=createPropagationService(chase,chaseOptions),T=ts.stateAt(time,{sampled:false}),S=cs.stateAt(time,{sampled:false});
    if(T.status!=='ok'||S.status!=='ok')return {status:'unavailable',target:T,chase:S};
    if(T.epochMs!==S.epochMs)throw new RangeError('Common epoch required');
    // @eq NMC-009 — Equation (168): target-basis impulse and exact relative reconstruction.
    const impulse=applyImpulse(S,dv,targetOptions.mu,{frame:'RIC',reference:T}),before=relativeRic(T,S),after=relativeRic(T,{...S,r:impulse.r,v:impulse.v});
    const result={status:'ok',time,target:T,chase:S,impulse,before:[...before.r,...before.v],after:[...after.r,...after.v]};
    if(span>0){
        // Keep physical properties fixed for this impulse preview; use executeManeuvers for mass accounting.
        const post=createPropagationService({r:impulse.r,v:impulse.v,t:time},chaseOptions);
        const times=Array.from({length:count},(_,k)=>finite(time+span*k/(count-1)));
        const unburned=times.map(t=>relativeAt(ts,cs,t)),burned=times.map(t=>relativeAt(ts,post,t));
        result.trajectory={times,unburned,burned,complete:[...unburned,...burned].every(x=>x.status==='ok')};
    }
    return result;
}

/** Target modal changes at a future burn epoch and return the matching trajectory preview. */
export function planNmcChangeAtTime(state,n,time,desired,{positionTolerance=1e-8,maxDeltaV=Infinity,...preview}={}){
    relativeState6(state);validateMeanMotion(n);finite(time);if(time<0)throw new RangeError('Future time required');
    const before=cwPropagate(state,n,time),plan=planNmcChange(before,n,desired,{positionTolerance,maxDeltaV});
    if(plan.status!=='planned')return {...plan,time,before};
    return {...planBurnAtTime(state,n,time,plan.dv,preview),totalDv:plan.totalDv};
}
export function planNmcChangeAtPhase(state,n,phase,desired,{axis='in-plane',strictFuture=false,...options}={}){
    const next=nextNmcPhase(rmoeFromState(state,n),n,phase,{axis,strictFuture});
    return next.status==='ok'?planNmcChangeAtTime(state,n,next.time,desired,options):next;
}
/** Apply signed changes to selected modal characteristics, at the current burn epoch. */
export function planNmcDelta(state,n,changes,options={}){
    const before=rmoeFromState(state,n),desired={};
    if(!changes||typeof changes!=='object'||Array.isArray(changes))throw new RangeError('Invalid modal changes');
    // @eq NMC-010 — Equation (169)
    for(const [k,d] of Object.entries(changes)){
        if(!['xc','yc0','C','zmax','M0','dM0'].includes(k))throw new RangeError('Unknown modal constraint');finite(d);
        if(before[k]===null)return {status:'undefined-phase'};desired[k]=finite(before[k]+d);
    }
    return planNmcChange(state,n,desired,options);
}
