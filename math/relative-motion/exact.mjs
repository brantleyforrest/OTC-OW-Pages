// Nonlinear relative geometry; no linearization of the independent propagations.
import {finite,norm,dot,subtract,vector3} from '../foundations/vectors.mjs';
import {relativeRic,chaseFromRic,ricFrame} from '../frames/frames.mjs';
import {createPropagationService} from '../propagation/propagate.mjs';
import {relativeState6,circularMeanMotion,cwPropagate} from './cw.mjs';
import {orbitalInvariants} from '../orbital-elements/elements.mjs';
function radius(rt,rtDot){finite(rt);finite(rtDot);if(!(rt>0))throw new RangeError('Positive target radius required');}
/** Target-centered straight offsets -> radius difference and angular arcs at target radius. */
export function curvilinearFromRect(state,rt,rtDot){
    relativeState6(state);radius(rt,rtDot);const [x,y,z,u,v,w]=state;
    // @eq REL-001 — Equation (104)
    const p=[rt+x,y,z],pd=[rtDot+u,v,w],P=norm(p),H=Math.hypot(p[0],p[1]);
    if(!(P>0)||H/P<=32*Number.EPSILON)throw new RangeError('Curvilinear longitude undefined at pole or origin');
    // @eq REL-002 — Equation (105)
    const theta=Math.atan2(p[1],p[0]),phi=Math.atan2(p[2],H),Pdot=dot(p.map(x=>x/P),pd);
    // @eq REL-003 — Equation (106)
    const Hdot=p[0]/H*pd[0]+p[1]/H*pd[1];
    const thetaDot=(p[0]/H*pd[1]-p[1]/H*pd[0])/H,phiDot=(H/P*pd[2]-p[2]/P*Hdot)/P;
    // @eq REL-004 — Equation (107)
    return [P-rt,rt*theta,rt*phi,Pdot-rtDot,rtDot*theta+rt*thetaDot,rtDot*phi+rt*phiDot].map(x=>finite(x));
}
export function rectFromCurvilinear(state,rt,rtDot){
    relativeState6(state);radius(rt,rtDot);const [x,y,z,u,v,w]=state;
    // @eq REL-005 — Equation (108)
    const P=rt+x,theta=y/rt,phi=z/rt,Pdot=rtDot+u;
    if(!(P>0)||Math.abs(phi)>=Math.PI/2||Math.cos(phi)<=32*Number.EPSILON||Math.abs(theta)>Math.PI+8*Number.EPSILON)throw new RangeError('Outside nonsingular principal curvilinear chart');
    const thetaDot=(v-rtDot*theta)/rt,phiDot=(w-rtDot*phi)/rt;
    const ct=Math.cos(theta),st=Math.sin(theta),cp=Math.cos(phi),sp=Math.sin(phi);
    // @eq REL-006 — Equation (109)
    const e=[cp*ct,cp*st,sp],et=[-cp*st,cp*ct,0],ep=[-sp*ct,-sp*st,cp];
    const p=e.map(x=>P*x),pd=e.map((x,k)=>Pdot*x+P*(et[k]*thetaDot+ep[k]*phiDot));
    return [p[0]-rt,p[1],p[2],pd[0]-rtDot,pd[1],pd[2]].map(x=>finite(x));
}
function synchronized(a,b){
    if(a.status!=='ok'||b.status!=='ok')return false;
    return a.t===b.t&&a.epochMs===b.epochMs;
}
/** Two services must use a common physical inertial frame and base epoch. */
export function relativeAt(targetService,chaseService,t,{axes='rectilinear',sampled=false}={}){
    if(!['rectilinear','curvilinear'].includes(axes))throw new RangeError('Invalid relative coordinate type');
    const T=targetService.stateAt(t,{sampled}),C=chaseService.stateAt(t,{sampled});
    // @eq REL-007 — Equation (110) (only simultaneous successful states)
    if(!synchronized(T,C)||T.t!==t)return {status:'unavailable',target:T,chase:C,rho:null,rhoDot:null,rect:null,range:null};
    const rel=relativeRic(T,C),rect=[...rel.r,...rel.v],rt=norm(T.r),rtDot=dot(T.r.map(x=>x/rt),T.v);
    const shown=axes==='curvilinear'?curvilinearFromRect(rect,rt,rtDot):rect;
    return {status:'ok',t,epochMs:T.epochMs,target:T,chase:C,axes,rho:shown.slice(0,3),rhoDot:shown.slice(3),rect:rect.slice(),range:norm(subtract(C.r,T.r)),basis:ricFrame(T.r,T.v,T.a)};
}
/** Construct an inertial chase initial state using the actual instantaneous target acceleration. */
export function chaseInitialFromRelative(target,state,axes='rectilinear'){
    relativeState6(state);if(!['rectilinear','curvilinear'].includes(axes))throw new RangeError('Invalid relative coordinate type');
    if(target.status!==undefined&&target.status!=='ok')throw new RangeError('Target state unavailable');
    const rt=norm(target.r),rd=dot(target.r.map(x=>x/rt),target.v);
    const rect=axes==='curvilinear'?rectFromCurvilinear(state,rt,rd):state;
    // @eq REL-008 — Equation (111)
    return {...chaseFromRic(target,rect.slice(0,3),rect.slice(3)),t:finite(target.t??0)};
}
/** Initial states/options are explicit; services can have different force/spacecraft parameters. */
export function createRelativeMotionService(targetInitial,chaseInitial,targetOptions,chaseOptions=targetOptions){
    const target=createPropagationService(targetInitial,targetOptions),chase=createPropagationService(chaseInitial,chaseOptions);
    return Object.freeze({stateAt:(t,q)=>relativeAt(target,chase,t,q),trajectory:(times,q)=>Array.from(times,t=>relativeAt(target,chase,t,q))});
}
/** CW prediction plus an inertial reconstruction for display, not a second exact orbit.
 * The reference state must be circular within a documented numerical tolerance.
 * Relative input is rectilinear; no perturbations or chase collision guarantee.
 */
export function createCwMotionService(targetInitial,initialRelative,{mu,epoch,circularTolerance=1e-10,forces={},minRadius=0}={}){
    relativeState6(initialRelative);finite(circularTolerance);
    if(circularTolerance<0||circularTolerance>1e-6||Object.values(forces).some(Boolean))throw new RangeError('CW requires unperturbed circular reference');
    const inv=orbitalInvariants(targetInitial.r,targetInitial.v,mu);
    if(inv.planeUnresolved||inv.energyKind!=='elliptical'||inv.e>circularTolerance)throw new RangeError('CW requires unperturbed circular reference');
    const t0=finite(targetInitial.t??0),n=circularMeanMotion(inv.a,mu),s0=initialRelative.slice();
    const target=createPropagationService(targetInitial,{mu,epoch,method:'kepler',minRadius});
    function stateAt(t){
        const T=target.stateAt(t);if(T.status!=='ok')return {status:'unavailable',target:T,rho:null,rhoDot:null,chase:null};
        // @eq CW-010 — Equation (130)
        const s=cwPropagate(s0,n,t-t0),chase=chaseFromRic(T,s.slice(0,3),s.slice(3));
        return {status:'ok',t,epochMs:T.epochMs,target:T,chase:{...chase,t,epochMs:T.epochMs},rho:s.slice(0,3),rhoDot:s.slice(3),range:norm(s.slice(0,3)),model:'cw'};
    }
    return Object.freeze({n,stateAt,trajectory:times=>Array.from(times,stateAt)});
}
