// Impulsive planning and execution. ECI and pre-burn rectilinear RIC; km, s, rad.
import {finite,vector3,norm,unit,dot,cross,add,subtract,scale,matVec,transpose,wrapPositive,wrapPi,TWO_PI} from '../foundations/vectors.mjs';
import {validateMu} from '../foundations/constants/profiles.mjs';
import {ricBasis} from '../frames/frames.mjs';
import {elementsFromState,stateFromElements} from '../orbital-elements/elements.mjs';
import {createPropagationService} from '../propagation/propagate.mjs';
import {impulsePropellant} from '../propulsion/propulsion.mjs';
import {solveLinear} from '../foundations/numerics.mjs';
function pos(x){finite(x);if(!(x>0))throw new RangeError('Expected positive scalar');return x;}
function nonneg(x){finite(x);if(x<0)throw new RangeError('Expected nonnegative scalar');return x;}
/** Exact velocity jump. RIC means the specified reference's pre-burn basis (default self). */
export function applyImpulse(state,dv,mu,{frame='ECI',reference=state}={}){
    validateMu(mu);vector3(state.r);vector3(state.v);vector3(dv);
    if(frame!=='ECI'&&frame!=='RIC')throw new RangeError('Expected ECI or rectilinear RIC impulse');
    if(frame==='RIC'&&reference!==state&&(state.t===undefined||reference.t!==state.t||(reference.status!==undefined&&reference.status!=='ok')||(state.epochMs!==undefined&&reference.epochMs!==undefined&&state.epochMs!==reference.epochMs)))throw new RangeError('RIC reference must be simultaneous');
    // @eq MAN-001 — Equation (131)
    const inertialDv=frame==='RIC'?matVec(transpose(ricBasis(reference.r,reference.v)),dv):dv.slice();
    const r=state.r.slice(),v=add(state.v,inertialDv),before=elementsFromState(state.r,state.v,mu),after=elementsFromState(r,v,mu);
    // @eq MAN-002 — Equation (132)
    const energyChange=finite(dot(state.v,inertialDv)+dot(inertialDv,inertialDv)/2),angularMomentumChange=cross(r,inertialDv);
    return {r,v,t:state.t,dv:inertialDv,magnitude:norm(inertialDv),before,after,energyChange,angularMomentumChange};
}
/** Gauss variation due only to applied RIC perturbing acceleration or small RIC impulse.
 * Linear map; input units km/s² -> rates, km/s -> first-order changes. */
export function gaussVariation(state,components,mu){
    const o=elementsFromState(state.r,state.v,mu);vector3(components);
    if(o.planeUnresolved||o.e<1e-8||Math.abs(Math.sin(o.i))<1e-8||o.a===null)throw new RangeError('Gauss classical-element map singular or ill-conditioned');
    const [R,T,N]=components,{p,H: h,R:r,e,a,i,argp,nu}=o,u=argp+nu,s=Math.sin(nu),c=Math.cos(nu);
    // @eq MAN-003 — Equation (133)
    const dp=2*p*r/h*T,da=2*a*a/h*(e*s*R+p/r*T),de=(p*s*R+((p+r)*c+r*e)*T)/h;
    // @eq MAN-004 — Equation (134)
    const di=r*Math.cos(u)/h*N,draan=r*Math.sin(u)/(h*Math.sin(i))*N;
    const inPlane=(-p*c*R+(p+r)*s*T)/(h*e);
    const dargp=inPlane-Math.cos(i)*draan,dnu=-inPlane;
    return Object.fromEntries(Object.entries({p:dp,a:da,e:de,i:di,raan:draan,argp:dargp,nu:dnu}).map(([k,v])=>[k,finite(v)]));
}
/** Exact target velocity at the current location. Target orbit must pass through it. */
export function targetOrbitImpulse(state,desired,mu,{positionTolerance=1e-6}={}){
    nonneg(positionTolerance);const target=stateFromElements(desired,mu);
    if(norm(subtract(target.r,state.r))>positionTolerance)throw new RangeError('Target orbit state does not coincide with burn position');
    // @eq MAN-005 — Equation (135)
    return applyImpulse(state,subtract(target.v,state.v),mu);
}
/** Turn orbital plane around current radius; retain radial speed and transverse speed. */
export function planeChangeImpulse(state,normal,mu,{planeTolerance=1e-12}={}){
    if(!(finite(planeTolerance)>=0&&planeTolerance<1e-3))throw new RangeError('Invalid plane tolerance');
    const er=unit(state.r),en=unit(normal),Q=ricBasis(state.r,state.v);
    if(Math.abs(dot(er,en))>planeTolerance)throw new RangeError('Desired plane does not contain burn position');
    // @eq MAN-006 — Equation (136)
    const v=add(scale(er,dot(state.v,er)),scale(unit(cross(en,er)),dot(state.v,Q[1])));
    return applyImpulse(state,subtract(v,state.v),mu);
}
export function combinedBurnMagnitude(v1,v2,angle){
    nonneg(v1);nonneg(v2);finite(angle);if(angle<0||angle>Math.PI)throw new RangeError('Angle outside [0,pi]');
    // @eq MAN-007 — Equation (137)
    return finite(Math.hypot(v2-v1,2*Math.sqrt(v1)*Math.sqrt(v2)*Math.sin(angle/2)));
}
export function hohmannTransfer(r1,r2,mu){
    pos(r1);pos(r2);validateMu(mu);
    // @eq MAN-008 — Equation (138)
    const a=r1/2+r2/2,time=Math.PI*a/Math.sqrt(mu/a),v1=Math.sqrt(mu/r1),v2=Math.sqrt(mu/r2),vt1=v1*Math.sqrt(r2/a),vt2=v2*Math.sqrt(r1/a);
    // @eq MAN-009 — Equation (139)
    const dv1=vt1-v1,dv2=v2-vt2;
    return {a,time:finite(time),v1,v2,vt1,vt2,dv1,dv2,totalDv:finite(Math.abs(dv1)+Math.abs(dv2))};
}
/** phase is CHASE longitude minus TARGET longitude, radians; first nonnegative wait. */
export function coplanarRendezvous(rChase,rTarget,phase,mu){
    finite(phase);const h=hohmannTransfer(rChase,rTarget,mu),nc=h.v1/rChase,nt=h.v2/rTarget;
    // @eq MAN-010 — Equation (140)
    const q=circularRendezvousTiming(rChase,rTarget,phase,mu);
    if(q.status==='same-rate')return {status:'same-rate',wait:null,desired:q.desired,transfer:h};
    return {status:'planned',wait:q.wait,desired:q.desired,arrivalTime:finite(q.wait+h.time),transfer:h};
}
/** Same circular orbit, k complete phasing revolutions. Positive phase means chase ahead. */
export function coorbitalPhasing(radius,phase,k,mu,{minRadius=0}={}){
    pos(radius);validateMu(mu);finite(phase);nonneg(minRadius);if(!Number.isSafeInteger(k)||k<1)throw new RangeError('Positive integer revolution count required');
    const speed=Math.sqrt(mu/radius),n=speed/radius,phi=wrapPi(phase);
    // @eq MAN-011 — Equation (141)
    const period=finite((TWO_PI+phi/k)/n),time=finite(k*period),a=finite(Math.cbrt(mu)*Math.pow(period/TWO_PI,2/3)),rp=Math.min(radius,2*a-radius);
    if(!(rp>minRadius))return {status:'infeasible-radius',rp,a,time};
    // @eq MAN-012 — Equation (142)
    const vp=finite(speed*Math.sqrt(2-radius/a)),dv1=vp-speed;
    return {status:'planned',period,time,a,rp,dv1,dv2:-dv1,totalDv:2*Math.abs(dv1)};
}
/** Execute ordered forward-time impulses; no teleportation on failure. Epoch is at t=0. */
export function executeManeuvers(initial,burns,endTime,options,{propulsion=null}={}){
    const start=initial.t??0;finite(start);finite(endTime);if(endTime<start||!Array.isArray(burns))throw new RangeError('Invalid execution timeline');
    let prev=start;for(const b of burns){finite(b.t);vector3(b.dv);if(b.t<prev||b.t>endTime)throw new RangeError('Burns must be ordered within execution interval');if(b.frame!==undefined&&!['ECI','RIC'].includes(b.frame))throw new RangeError('Invalid burn frame');prev=b.t;}
    let state={r:initial.r.slice(),v:initial.v.slice(),t:start},mass=propulsion?.mass??null,totalDv=0;const events=[];
    if(propulsion)impulsePropellant(mass,0,propulsion.isp,propulsion.g0,propulsion.dryMass);
    const massSensitive=Boolean(options.forces?.drag||options.forces?.srp);
    if(propulsion&&massSensitive)pos(options.spacecraft?.areaToMass);
    function coast(t){
        // Fixed physical area during a coast; update area/mass at each impulsive mass change.
        // @eq MAN-015 — Equation (145)
        const coastOptions=propulsion&&massSensitive?{...options,spacecraft:{...options.spacecraft,areaToMass:options.spacecraft.areaToMass*propulsion.mass/mass}}:options;
        return createPropagationService(state,coastOptions).stateAt(t,{sampled:false});
    }
    const result=(status,stop=null)=>({status,stop,state,events,totalDv,mass});
    for(const b of burns){
        state=coast(b.t);if(state.status!=='ok')return result('stopped',state.stop);
        const jump=applyImpulse(state,b.dv,options.mu,{frame:b.frame??'ECI',reference:b.reference??state});
        const fuel=propulsion?impulsePropellant(mass,jump.magnitude,propulsion.isp,propulsion.g0,propulsion.dryMass):null;
        if(fuel&&!fuel.feasible)return result('insufficient-propellant');
        // @eq MAN-013 — Equation (143)
        const prior=state;state={r:jump.r,v:jump.v,t:b.t};totalDv=finite(totalDv+jump.magnitude);
        if(fuel)mass=Math.max(propulsion.dryMass,fuel.finalMass);
        events.push({t:b.t,before:prior,after:state,dv:jump.dv,magnitude:jump.magnitude,mass});
    }
    state=coast(endTime);return state.status==='ok'?result('ok'):result('stopped',state.stop);
}
export function rendezvousResidual(chase,target,{positionTolerance=1e-6,velocityTolerance=1e-9}={}){
    nonneg(positionTolerance);nonneg(velocityTolerance);
    if(chase.status!=='ok'||target.status!=='ok'||!Number.isFinite(chase.epochMs)||chase.epochMs!==target.epochMs||chase.t!==target.t)throw new RangeError('Requires successful simultaneous propagated states');
    // @eq MAN-014 — Equation (144)
    const dr=subtract(chase.r,target.r),dv=subtract(chase.v,target.v),positionError=norm(dr),velocityError=norm(dv);
    return {dr,dv,positionError,velocityError,success:positionError<=positionTolerance&&velocityError<=velocityTolerance};
}
/** Circular Hohmann transfer with arbitrary plane rotation at either apsis.
 * Desired normal must contain the line of apsides. Burn vectors in inertial axes. */
export function planHohmann(state,r2,mu,{normal=null,planeChangeAt='arrival',minRadius=0,circularTolerance=1e-10}={}){
    nonneg(minRadius);nonneg(circularTolerance);if(circularTolerance>1e-3)throw new RangeError('Circular tolerance too large');if(!['departure','arrival'].includes(planeChangeAt))throw new RangeError('Invalid plane change location');
    const o=elementsFromState(state.r,state.v,mu);if(o.planeUnresolved||o.energyKind!=='elliptical'||o.e>circularTolerance)throw new RangeError('Circular initial orbit required');
    const h=hohmannTransfer(o.R,r2,mu);if(Math.min(o.R,r2)<=minRadius)throw new RangeError('Transfer intersects minimum radius');
    const er=unit(state.r),before=unit(o.h),after=normal===null?before:unit(normal);
    if(Math.abs(dot(after,er))>1e-12)throw new RangeError('Target plane must contain transfer apsides');
    const t0=state.t??0;finite(t0);const endTime=finite(t0+h.time);
    // @eq MAN-016 — Equation (146)
    const it=unit(cross(planeChangeAt==='departure'?after:before,er)),i2=unit(cross(after,er));
    const dv1=subtract(scale(it,h.vt1),state.v),dv2=subtract(scale(it,h.vt2),scale(i2,h.v2));
    return {transfer:h,endTime,burns:[{t:t0,dv:dv1},{t:endTime,dv:dv2}],totalDv:norm(dv1)+norm(dv2),target:{r:scale(er,-r2),v:scale(i2,-h.v2)}};
}
/** Ideal coplanar circular rendezvous: plan using actual initial states, never snap at arrival. */
export function planCircularRendezvous(chase,target,mu,{minRadius=0,circularTolerance=1e-10}={}){
    nonneg(minRadius);nonneg(circularTolerance);if(circularTolerance>1e-3)throw new RangeError('Circular tolerance too large');
    const t0=chase.t??0;if(t0!==(target.t??0))throw new RangeError('Initial epochs must coincide');
    const c=elementsFromState(chase.r,chase.v,mu),g=elementsFromState(target.r,target.v,mu);
    if(c.planeUnresolved||g.planeUnresolved||c.energyKind!=='elliptical'||g.energyKind!=='elliptical'||Math.max(c.e,g.e)>circularTolerance||norm(subtract(unit(c.h),unit(g.h)))>1e-10)throw new RangeError('Same-direction coplanar circular orbits required');
    if(Math.min(c.R,g.R)<=minRadius)throw new RangeError('Initial orbit intersects minimum radius');
    const er=unit(chase.r),et=unit(cross(unit(c.h),er));
    // @eq MAN-017 — Equation (147)
    const phase=Math.atan2(-dot(unit(target.r),et),dot(unit(target.r),er)),timing=coplanarRendezvous(c.R,g.R,phase,mu);
    if(timing.status!=='planned')return timing;
    const q=c.V/c.R*timing.wait,departure={r:scale(add(scale(er,Math.cos(q)),scale(et,Math.sin(q))),c.R),v:scale(add(scale(er,-Math.sin(q)),scale(et,Math.cos(q))),c.V),t:t0+timing.wait};
    return {...planHohmann(departure,g.R,mu,{minRadius,circularTolerance}),status:'planned',timing};
}
/** Plan same-orbit phasing at the initial position, with a return impulse after k revolutions. */
export function planCoorbitalPhasing(chase,target,k,mu,{minRadius=0,circularTolerance=1e-10,radiusTolerance=1e-6}={}){
    nonneg(minRadius);nonneg(circularTolerance);if(circularTolerance>1e-3)throw new RangeError('Circular tolerance too large');
    const t0=chase.t??0;if(t0!==(target.t??0))throw new RangeError('Initial epochs must coincide');
    const c=elementsFromState(chase.r,chase.v,mu),g=elementsFromState(target.r,target.v,mu);nonneg(radiusTolerance);
    if(c.planeUnresolved||g.planeUnresolved||c.energyKind!=='elliptical'||g.energyKind!=='elliptical'||Math.max(c.e,g.e)>circularTolerance||Math.abs(c.R-g.R)>radiusTolerance||norm(subtract(unit(c.h),unit(g.h)))>1e-10)throw new RangeError('Same circular orbit required');
    const er=unit(chase.r),et=unit(cross(unit(c.h),er));
    const phase=Math.atan2(-dot(unit(target.r),et),dot(unit(target.r),er)),plan=coorbitalPhasing(c.R,phase,k,mu,{minRadius});
    if(plan.status!=='planned')return plan;
    // @eq MAN-018 — Equation (148)
    const dv=scale(et,plan.dv1),endTime=finite(t0+plan.time);
    return {...plan,endTime,burns:[{t:t0,dv},{t:endTime,dv:scale(dv,-1)}]};
}
/** Choose three independent small element changes. Caller bounds impulse size.
 * Returns the actual post-impulse elements as well as predicted changes. */
export function planGaussImpulse(state,changes,mu,{maxDeltaV,pivotTolerance=1e-10}={}){
    pos(maxDeltaV);const keys=Object.keys(changes);if(keys.length!==3||keys.some(k=>!['p','a','e','i','raan','argp','nu'].includes(k)))throw new RangeError('Choose exactly three classical element changes');
    const columns=[[1,0,0],[0,1,0],[0,0,1]].map(x=>gaussVariation(state,x,mu));
    // @eq MAN-019 — Equation (149)
    const A=keys.map(k=>columns.map(c=>c[k])),b=keys.map(k=>finite(changes[k]));let dv;
    try{dv=solveLinear(A,b,{pivotTol:pivotTolerance});}catch(e){if(e instanceof RangeError)return {status:'singular-target'};throw e;}
    if(norm(dv)>maxDeltaV)return {status:'impulse-budget',dv};
    const predicted=gaussVariation(state,dv,mu),jump=applyImpulse(state,dv,mu,{frame:'RIC'});
    const actual=Object.fromEntries(keys.map(k=>[k,['raan','argp','nu','i'].includes(k)&&jump.after[k]!=null?wrapPi(jump.after[k]-jump.before[k]):jump.after[k]==null?null:jump.after[k]-jump.before[k]]));
    return {status:'planned',dv,predicted,actual,jump};
}

/** Circular coplanar phase matching, radians and seconds. Rates positive; phase = chase minus target.
 * Legacy time wrapping is provided only for reproducing the lesson's near-boundary policy;
 * the default reduces phase before dividing to avoid adding a large synodic period. */
export function rendezvousPhaseTiming(nc,nt,tof,phase,{rateTolerance=32*Number.EPSILON*Math.max(nc,nt),lessonTimeWrap=false,rateOverride,desiredOverride}={}){
    pos(nc);pos(nt);nonneg(tof);finite(phase);nonneg(rateTolerance);
    // @eq MAN-010 — Equation (140)
    const targetTravel=nt*tof,desired=desiredOverride===undefined?wrapPositive(targetTravel-Math.PI,TWO_PI):wrapPositive(finite(desiredOverride),TWO_PI),rate=rateOverride===undefined?nc-nt:finite(rateOverride);
    const sameRate=lessonTimeWrap?Math.abs(rate)<rateTolerance:Math.abs(rate)<=rateTolerance;
    if(sameRate||rate===0)return {status:'same-rate',desired,rate,targetTravel,synodicPeriod:Infinity,wait:null,rawWait:null,k:0};
    const synodicPeriod=TWO_PI/Math.abs(rate),delta=desired-wrapPositive(phase,TWO_PI),rawWait=delta/rate;
    const stableDelta=(desiredOverride??desired)-phase%TWO_PI;
    let wait=lessonTimeWrap?((rawWait%synodicPeriod)+synodicPeriod)%synodicPeriod:wrapPositive(Math.sign(rate)*stableDelta,TWO_PI)/Math.abs(rate);
    if(lessonTimeWrap&&Math.abs(wait-synodicPeriod)<1e-4)wait=0;
    const k=Math.round((wait*rate-delta)/TWO_PI);
    return {status:'planned',desired,rate,targetTravel,synodicPeriod,wait:finite(wait),rawWait,k};
}

/** Circular coplanar timing, including nearly equal radii. Phase = chase minus target [rad].
 * log1p/expm1 avoid subtracting nearly equal mean motions and transfer angles.
 * A nonzero representable radial separation can give a very long finite wait.
 * This is phase matching, not certification of a propagated rendezvous. */
export function circularRendezvousTiming(rChase,rTarget,phase,mu){
    const h=hohmannTransfer(rChase,rTarget,mu),nc=h.v1/rChase,nt=h.v2/rTarget;
    // @eq MAN-010 — Equation (140)
    // @eq MAN-021 — Equation (208)
    const rate=-nc*Math.expm1(-1.5*Math.log1p((rTarget-rChase)/rChase));
    const desired=Math.PI*Math.expm1(1.5*Math.log1p((rChase-rTarget)/(2*rTarget)));
    return rendezvousPhaseTiming(nc,nt,h.time,phase,{rateTolerance:0,rateOverride:rate,desiredOverride:desired});
}
