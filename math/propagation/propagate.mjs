// Portable propagation services. Time is seconds after an explicit base epoch.
// No global settings, wall clock, mutable satellite identity, or visualization dependencies.
import {finite,vector3,norm} from '../foundations/vectors.mjs';
import {validateMu} from '../foundations/constants/profiles.mjs';
import {epochMilliseconds} from '../time/time.mjs';
import {orbitalInvariants} from '../orbital-elements/elements.mjs';
import {quinticHermite,exteriorHermiteSegment} from '../foundations/numerics.mjs';
import {propagateKepler,propagateElliptical,propagateUniversal} from './kepler.mjs';
import {propagateCowell,dynamicalTime} from './cowell.mjs';
import {createAcceleration} from './forces.mjs';

const METHODS=['auto','kepler','elliptical','universal','cowell'];
const KEPLER={kepler:propagateKepler,elliptical:propagateElliptical,universal:propagateUniversal};
const copyNode=n=>({t:n.t,r:n.r.slice(),v:n.v.slice(),a:n.a.slice(),formulation:n.formulation});

/** Nominal interval between cache nodes, seconds. This is a resolution heuristic, not an error bound. */
export function trajectorySampleStep(r,v,mu,samplesPerOrbit=192,maxSampleStep=Infinity){
    if(!Number.isSafeInteger(samplesPerOrbit)||samplesPerOrbit<16||!(typeof maxSampleStep==='number'&&maxSampleStep>0))throw new RangeError('Invalid sampling controls');
    // @eq SVC-001 — Equation (87)
    const h=Math.min(maxSampleStep,2*Math.PI*dynamicalTime(r,v,mu)/samplesPerOrbit);
    if(!(Number.isFinite(h)&&h>0))throw new RangeError('Unrepresentable sample interval');
    return h;
}

/** Locate the two surrounding nodes in a monotone signed-time list. Never extrapolate. */
export function sampleBracket(nodes,t,direction){
    finite(t);if(![1,-1].includes(direction)||!nodes.length)throw new RangeError('Invalid sample list');
    const x=direction*t;
    if(x<direction*nodes[0].t||x>direction*nodes.at(-1).t)throw new RangeError('Time outside sample list');
    let lo=0,hi=nodes.length-1;
    // @eq SVC-002 — Equation (88)
    while(hi-lo>1){const mid=lo+Math.floor((hi-lo)/2);if(direction*nodes[mid].t<=x)lo=mid;else hi=mid;}
    if(nodes[lo].t===t)return [lo,lo];if(nodes[hi].t===t)return [hi,hi];return [lo,hi];
}

/** Create a private cache tied to a copied state and fixed physical/numerical options.
 * stateAt returns {r,v,a,t,requestedT,epochMs,status,stop,method,formulation,solver,source}.
 * t is the actual time of the returned state, never a requested time after failure.
 * a is the physical force-model acceleration, not the polynomial second derivative.
 * Invalid configuration throws; propagation RangeErrors yield a stopped state.
 * minRadius=0 is point-mass only. Positive radius is a conservative Kepler guard
 * and a conservative dense-interpolant Cowell guard, not a certified exact ODE event locator.
 */
export function createPropagationService(initial,options={}){
    const {r,v,t=0}=initial;vector3(r);vector3(v);finite(t);const mu=validateMu(options.mu);
    const {method='auto',solver='PD78',epoch,forces={},spacecraft={},earth,dut1=0,
        rtol=1e-12,atolPosition=1e-12,atolVelocity=1e-12,stepsPerOrbit=1000,maxStep=Infinity,maxSteps=1000000,
        maxIterations=128,minRadius=0,samplesPerOrbit=192,maxSampleStep=Infinity,maxNodes=20000,surfaceTolerance=1e-6}=options;
    if(!METHODS.includes(method)||!['RK4','PD78'].includes(solver))throw new RangeError('Invalid propagation method or solver');
    if(!Number.isSafeInteger(maxNodes)||maxNodes<2||!Number.isSafeInteger(maxIterations)||maxIterations<1||!Number.isFinite(minRadius)||minRadius<0||!Number.isFinite(surfaceTolerance)||surfaceTolerance<=0)throw new RangeError('Invalid service controls');
    if(options.onStep!==undefined)throw new TypeError('Callbacks are not supported by the cached service; use propagateCowell directly');
    const base=epochMilliseconds(epoch),forceSnapshot={...forces},scSnapshot={...spacecraft},earthSnapshot=earth&&{...earth};
    const selected=method==='auto'?(Object.values(forceSnapshot).some(Boolean)?'cowell':'kepler'):method;
    if(selected!=='cowell'&&Object.values(forceSnapshot).some(Boolean))throw new RangeError('Kepler cannot include perturbations');
    const physics={mu,earth:earthSnapshot,forces:forceSnapshot,spacecraft:scSnapshot,dut1};
    const accel=createAcceleration(physics),cowellOptions={...physics,solver,rtol,atolPosition,atolVelocity,stepsPerOrbit,maxStep,maxSteps,minRadius,surfaceTolerance};
    // @eq SVC-003 — Equation (89)
    const atEpoch=tt=>finite(base+1000*tt,'state epoch milliseconds');
    // @eq SVC-008 — Equation (94) (physical acceleration at the returned state)
    const node=(tt,rr,vv,formulation=null)=>({t:tt,r:rr.slice(),v:vv.slice(),a:accel(rr,vv,atEpoch(tt)),formulation});
    if(!(norm(r)>minRadius))throw new RangeError('Initial state at or below minimum radius');
    const first=node(t,r,v);trajectorySampleStep(r,v,mu,samplesPerOrbit,maxSampleStep);
    // Validate integrator controls up front, without integrating any nonzero time.
    if(selected==='cowell')propagateCowell(r,v,0,{...cowellOptions,epoch:atEpoch(t)});
    const forward=[first],backward=[first];let integrations=0,interpolations=0;
    let guarded=false,speedBound=Infinity;
    if(selected!=='cowell'&&minRadius>0){
        const inv=orbitalInvariants(r,v,mu);
        // @eq SVC-004 — Equation (90)
        const rp=inv.p/(1+inv.e);
        guarded=inv.planeUnresolved||rp<=minRadius*(1+1e-10);
        // @eq SVC-005 — Equation (91)
        speedBound=Math.hypot(norm(v),Math.sqrt(2*(mu/minRadius)));
        if(!Number.isFinite(speedBound))throw new RangeError('Unrepresentable surface guard speed');
    }
    function result(n,requestedT,source,stop=null,polynomialAcceleration=null){
        return {...copyNode(n),requestedT,epochMs:atEpoch(n.t),status:stop?'stopped':'ok',stop,
            method:selected,solver:selected==='cowell'?solver:null,source,
            polynomialAcceleration:polynomialAcceleration&&polynomialAcceleration.slice()};
    }
    function stopped(n,requestedT,code,message){return result(n,requestedT,'last-valid',{code,message});}
    function advance(n,target){
        // @eq SVC-006 — Equation (92)
        const dt=finite(target-n.t,'propagation interval');let last=n;
        try{
            integrations++;
            const s=selected==='cowell'?propagateCowell(n.r,n.v,dt,{...cowellOptions,epoch:atEpoch(n.t),onStep:x=>{
                if(x.accepted)last=node(x.t===dt?target:n.t+x.t,x.trial.slice(0,3),x.trial.slice(3));
            }}):KEPLER[selected](n.r,n.v,dt,mu,{maxIterations});
            if(!(norm(s.r)>minRadius))return {last,code:'minimum-radius',message:'Endpoint at or below minimum radius'};
            return {last:node(target,s.r,s.v,s.method??null)};
        }catch(err){if(!(err instanceof RangeError))throw err;return {last,code:/minimum radius/i.test(err.message)?'minimum-radius':'propagation-failure',message:err.message};}
    }
    function direct(target){
        if(target===first.t)return result(first,target,'initial');
        const x=advance(first,target);return x.code?stopped(x.last,target,x.code,x.message):result(x.last,target,'direct');
    }
    function cached(target){
        if(target===first.t)return result(first,target,'initial');
        const dir=target>first.t?1:-1,list=dir===1?forward:backward;
        while(dir*(target-list.at(-1).t)>0){
            const n=list.at(-1);
            if(list.length>=maxNodes)return stopped(n,target,'sample-budget','Directional sample budget exhausted');
            let h=trajectorySampleStep(n.r,n.v,mu,samplesPerOrbit,maxSampleStep);
            if(guarded){
                const clearance=norm(n.r)-minRadius;
                if(clearance<=surfaceTolerance)return stopped(n,target,'surface-proximity','Conservative Kepler surface clearance tolerance reached; not an exact event time');
                // @eq SVC-007 — Equation (93)
                h=Math.min(h,clearance/(2*speedBound));
            }
            const next=n.t+dir*h;
            if(!Number.isFinite(next)||next===n.t)return stopped(n,target,'time-resolution','Sample time cannot advance');
            const inside=dir*(next-target)>0;
            // Guarded analytical paths never need interpolation. Shorten the final arc to the query.
            const x=advance(n,guarded&&inside?target:next);
            if(x.code){
                // A speculative full cache interval can fail AFTER the requested time. Retry only
                // to the requested time, and do not poison either directional cache with failures.
                if(inside&&!guarded){const y=advance(n,target);return y.code?stopped(y.last,target,y.code,y.message):result(y.last,target,'direct-fallback');}
                return stopped(x.last,target,x.code,x.message);
            }
            if(guarded&&inside)return result(x.last,target,'guarded-direct');
            list.push(x.last);
        }
        const [i,j]=sampleBracket(list,target,dir);
        if(i===j)return result(list[i],target,'sample-node');
        if(guarded||(minRadius>0&&!exteriorHermiteSegment(list[i],list[j],minRadius))){const x=advance(list[i],target);return x.code?stopped(x.last,target,x.code,x.message):result(x.last,target,'guarded-direct');}
        // @eq SVC-008 — Equation (94)
        let p;
        try{p=quinticHermite(list[i],list[j],target);interpolations++;}
        catch(err){if(!(err instanceof RangeError))throw err;const x=advance(list[i],target);return x.code?stopped(x.last,target,x.code,x.message):result(x.last,target,'direct-fallback');}
        if(!(norm(p.r)>minRadius)){const x=advance(list[i],target);return x.code?stopped(x.last,target,x.code,x.message):result(x.last,target,'direct-fallback');}
        try{return result(node(target,p.r,p.v),target,'interpolated',null,p.a);}
        catch(err){if(!(err instanceof RangeError))throw err;return stopped(list[i],target,'propagation-failure',err.message);}
    }
    function stateAt(target,{sampled=true}={}){
        finite(target,'requested time');atEpoch(target);
        if(typeof sampled!=='boolean')throw new TypeError('sampled must be boolean');
        return guarded||(sampled&&selected==='cowell')?cached(target):direct(target);
    }
    return Object.freeze({stateAt,trajectory:(times,query)=>Array.from(times,tt=>stateAt(tt,query)),
        cacheInfo:()=>({forwardNodes:forward.length,backwardNodes:backward.length,integrations,interpolations}),
        clearCache:()=>{forward.splice(1);backward.splice(1);integrations=interpolations=0;},method:selected});
}
/** One-shot state request; direct by default, except conservative analytical surface guard. */
export function propagateState(initial,t,options){return createPropagationService(initial,options).stateAt(t,{sampled:false});}
