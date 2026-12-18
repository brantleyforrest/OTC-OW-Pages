// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {getForceInputs} from './force-inputs.mjs';

export function createCowellService(C, OC, FO) {
        const T = { TABLEAUS: OC.SOLVERS, IDS: OC.SOLVER_IDS, DEFAULT_ID: OC.DEFAULTS.solver };
        const F = FO;   // forces section
        const MAX_STEPS = OC.LIMITS.cowellMaxSteps;

        /* ------------------------------------------------------------------ */
        /* Solver setting (the site settings; default Prince–Dormand 8(7))      */
        /* ------------------------------------------------------------------ */
        function solverIds() { return T.IDS.slice(); }

        // The solver the site settings choose (PD78 unless changed).
        function getSolver() {
            const id = OC.Settings.get().solver;
            return T.TABLEAUS[id] ? id : T.DEFAULT_ID;
        }

        /* ------------------------------------------------------------------ */
        /* Equations of motion                                                */
        /* ------------------------------------------------------------------ */
        const K=canonical;
        function makeDerivative(constants,forces={},spacecraft={},epochMs=F.LOAD_TIME_MS){
            const accel=F.makeAcceleration(forces,constants,spacecraft);
            return K.cowellDerivative((r,v,ms)=>accel(r,v,F.julianDate(ms)),epochMs);
        }
        function rkStep(tab,f,t,y,h,k0){
            const id=Object.keys(T.TABLEAUS).find(key=>T.TABLEAUS[key]===tab);
            if(!id)throw new RangeError('Unknown or modified solver tableau');
            if(k0)throw new RangeError('External slope reuse not supported');
            const res=K.rkStep(id,f,t,Array.from(y),h);
            return {y:res.y,err:res.error,kFirst:res.stages[0],kLast:res.stages.at(-1),evals:res.evals};
        }
        function canonicalOptions(options={}){
            const id=options.solver||getSolver(),c=options.constants||{},forces=options.forces||{},spacecraft=options.spacecraft||{};
            const earth={...F.DEFAULT_CONSTANTS,...c};
            if(c.J22!==undefined&&c.LON22!==undefined&&c.C22===undefined){delete earth.C22;delete earth.S22;}
            return {mu:c.mu,earth,forces,spacecraft:{...F.DEFAULT_SPACECRAFT,...spacecraft},solver:id,
                rtol:options.rtol??1e-12,atolPosition:options.atol??1e-12,atolVelocity:options.atol??1e-12,stepsPerOrbit:options.stepsPerOrbit||1000,maxSteps:MAX_STEPS,minRadius:options.minRadius??0};
        }
        function makeStepper(options={}){
            const config=canonicalOptions(options),prepared=config.solver==='PD78'?K.createCowellStepper(config):null;
            return (r0,v0,dt,epoch)=>{
                const r=Array.from(r0),v=Array.from(v0),ms=F.toMs(epoch);
                const maxStep=config.solver==='RK4'?.9*2*Math.PI/config.stepsPerOrbit*Math.min(K.periapsisTime(r,v,config.mu),K.dynamicalTime(r,v,config.mu)):Infinity;
                const {t,...result}=prepared?prepared(r,v,dt,ms):K.propagateCowell(r,v,dt,{...config,epoch:ms,maxStep});
                return result;
            };
        }
        function propagate(r0,v0,dt,options={}){return makeStepper(options)(r0,v0,dt,options.epoch);}

        // States at each time in times (seconds from the start, any order, may be negative).
        // Integrates outward from t = 0 in each direction, so each segment continues the last.
        function trajectory(r0, v0, times, options = {}) {
            const out = new Array(times.length);
            const epochMs = F.toMs(options.epoch);
            const order = times.map((t, i) => i);
            for (const sign of [1, -1]) {
                const idx = order.filter((i) => (sign > 0 ? times[i] >= 0 : times[i] < 0))
                    .sort((i, j) => sign * (times[i] - times[j]));
                let r = r0, v = v0, t = 0;
                for (const i of idx) {
                    const res = propagate(r, v, times[i] - t, { ...options, epoch: epochMs + t * 1000 });
                    r = res.r; v = res.v; t = times[i];
                    out[i] = { t, r, v };
                }
            }
            return out;
        }

        return { solverIds, getSolver, makeDerivative, rkStep, propagate, trajectory, makeStepper };
    }
export const getCowellService=perProfile(C=>createCowellService(C,modelInputs,getForceInputs(C)));
