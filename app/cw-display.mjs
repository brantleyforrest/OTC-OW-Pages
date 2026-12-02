// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {angles} from './orbit-units.mjs';

export function createCwDisplay(C, OC, A) {
        const { D2R, R2D, TWO_PI, wrap360 } = A;
        const TINY = 1e-9;

        // RMOE compatibility boundary: classic degrees and typed position buffers.
        const K=canonical;
        const modal=m=>({...m,M0:m.M0==null?(m.C===0?null:0):m.M0*D2R,dM0:m.dM0==null?(m.zmax===0?null:0):m.dM0*D2R});
        const degrees=m=>({...m,M0:m.M0===null?null:wrap360(m.M0*R2D),dM0:m.dM0===null?null:wrap360(m.dM0*R2D)});
        function rmoeFromState(state,n){
            const m=degrees(K.rmoeFromState(Array.from(state),n));
            if(m.C<TINY)m.M0=null;if(m.zmax<TINY)m.dM0=null;return m;
        }
        function stateFromRmoe(rmoe,n,t){return K.stateFromRmoe(modal(rmoe),n,t||0);}
        function nmcLoop(rmoe,count){return Float64Array.from(K.nmcLoop(modal(rmoe),count||120).flat());}
        function rmoeAt(rmoe,n,t){
            const m=degrees(K.rmoeAt(modal(rmoe),n,t));
            if(rmoe.M0===null)m.M0=null;if(rmoe.dM0===null)m.dM0=null;return m;
        }
        function driftRate(rmoe,n,aTarget){const {radPerRev,...v}=K.driftRate(modal(rmoe),n,aTarget);return {...v,degPerRev:radPerRev*R2D};}
        function boundaryTable(rmoe,n){
            const {inPlane,cross}=K.boundaryTable(modal(rmoe),n);
            return {inPlane:inPlane.map(({M,...s},i)=>({name:['Bottom','Front','Top','Back'][i],angle:i*90,...s})),cross:cross.map(({D,...s},i)=>({name:['+P.C.','Left','−P.C.','Right'][i],angle:i*90,...s}))};
        }
        function timeToAngle(nowDeg,targetDeg,n){return K.timeToPhase(nowDeg*D2R,targetDeg*D2R,n);}

        // ---------- CW equations (course model) ----------
        // Compatibility boundary: classic state shapes, canonical CW equations.
        function cwPropagate(state,n,t){return canonical.cwPropagate(Array.from(state),n,t);}
        function stm(n,t){return canonical.cwStm(n,t);}
        function transferVelocity(r0,r1,n,t){return canonical.cwTransferVelocity(Array.from(r0),Array.from(r1),n,t,{singularTol:1e-9}).v;}
        function applyBurn(state,dv){return canonical.applyRelativeBurn(Array.from(state),Array.from(dv));}

        // Rules of thumb. Results are km/s; "d" means want minus have.
        const rule=Object.fromEntries(['recenter','resize','raise','driftOverRevs','crossTrack'].map(name=>[name,(n,...args)=>K.rmoeBurnRules(n)[name](...args)]));
        const labels={perch:'Perch','linear-drift':'Drift','stationary-nmc':'NMC','drifting-nmc':'Drifting NMC','cross-track':'Cross-track motion','drifting-cross-track':'Snake','nmc-cross-track':'Cross-Track NMC',corkscrew:'Corkscrew'};
        function classifyMotion(rmoe){const {key,atTarget}=K.classifyRelativeMotion(modal(rmoe));return {key,label:atTarget?'At the target':labels[key]};}
        function sampleTrajectory(rmoe,n,t0,t1,count){return count===0?new Float64Array(0):Float64Array.from(K.sampleCwTrajectory(modal(rmoe),n,t0,t1,count).flatMap(s=>s.slice(0,3)));}

        return {
            rmoeFromState, stateFromRmoe, rmoeAt, nmcLoop, driftRate, boundaryTable, timeToAngle,
            cwPropagate, stm, transferVelocity, applyBurn, rule,
            classifyMotion, sampleTrajectory
        };
    }
export const getCwDisplay=perProfile(C=>createCwDisplay(C,modelInputs,angles));
