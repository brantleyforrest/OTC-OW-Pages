// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {getRelativeDisplay} from '../../../app/relative-display.mjs';

export function createBurnsModel(C, OC, M){

    // Chase's state at t = 0: at rest at the target, on a perch 10 km behind, or on an NMC
    // with C = 5 km starting at the given corner (M0).
    function initialState(start, corner, n) {
        if (start === 'perch') return [0, -10, 0, 0, 0, 0];
        if (start === 'nmc') return M.stateFromRmoe({ xc: 0, yc0: 0, C: 5, M0: corner, zmax: 0, dM0: null }, n, 0);
        return [0, 0, 0, 0, 0, 0];
    }

    // State at time t: the CW coast from the last burn at or before t. Each burn is
    // { t, after } with `after` the state just after it.
    function chaseStateAt(t, start, corner, burns, n) {
        let base = initialState(start, corner, n), tb = 0;
        for (const b of burns) { if (b.t <= t + 1e-9) { base = b.after; tb = b.t; } }
        return M.cwPropagate(base, n, t - tb);
    }

    // Time to coast until the next corner (M = stop) or, for stop = 'pc', the next plane
    // crossing (dM = 0 or 180). null when that angle is undefined. Never less than a sliver.
    function timeToCoastStop(rmoe, stop, n) {
        const P = 2 * Math.PI / n;
        const next = (now, ang) => { let dt = M.timeToAngle(now, ang, n); if (dt < 1e-4 * P) dt += P; return dt; };
        if (stop === 'pc') return rmoe.dM0 === null ? null : Math.min(next(rmoe.dM0, 0), next(rmoe.dM0, 180));
        return rmoe.M0 === null ? null : next(rmoe.M0, Number(stop));
    }

    // Positions along a CW coast from s0 for time T, count + 1 samples, pushed onto out.
    function coastPath(s0, n, T, count, out) {
        for (let k = 0; k <= count; k++) { const s = M.cwPropagate(s0, n, T * k / count); out.push([s[0], s[1], s[2]]); }
        return out;
    }

    // Natural motion: an NMC with C = 5 km, entered from a perch 10 km behind with one
    // radial burn, dV = -(n/2) dy_C.
    function naturalNmc(n) {
        const rmoe = { xc: 0, yc0: 0, C: 5, M0: 270, zmax: 0, dM0: null };
        return {
            path: coastPath(M.stateFromRmoe(rmoe, n, 0), n, 2 * Math.PI / n, 120, []),
            from: [0, -10, 0],
            dv: [M.rule.recenter(n, 10), 0, 0]
        };
    }

    // Forced motion: a circle of the given radius in the R-I plane, flown as `count` CW legs
    // between waypoints, one lap in lapTime. Each burn turns the arrival velocity into the
    // next leg's departure velocity.
    function forcedCircle(n, radius, count, lapTime) {
        const plan=API.forcedCwCircle(radius,count,lapTime,n,{singularTol:1e-9});
        if(plan.status!=='planned')throw new RangeError(`CW circle: ${plan.status}`);
        const path=[],burns=[];
        for(const leg of plan.legs){
            burns.push({at:leg.depart.slice(0,3),dv:leg.departureDv});
            coastPath(leg.depart,n,leg.time,20,path);
        }
        return {path,burns,lapDv:plan.totalDv};
    }

    // Forced motion: a teardrop hold at r0, back at r0 after each cycle by one burn there.
    function teardropHold(n, r0, cycle) {
        const plan=API.teardropCwHold(Array.from(r0),cycle,n,{singularTol:1e-9});
        if(plan.status!=='planned')throw new RangeError(`CW hold: ${plan.status}`);
        const leg=plan.legs[0];
        return {path:coastPath(leg.depart,n,cycle,90,[]),dv:leg.departureDv,cost:plan.totalDv};
    }
    return { initialState, chaseStateAt, timeToCoastStop, coastPath, naturalNmc, forcedCircle, teardropHold };
}
export const getBurnsModel=perProfile(C=>createBurnsModel(C,modelInputs,getRelativeDisplay(C)));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// RMV-005: Equation (154); see the traceability matrix for exact source ranges.
// RMV-006: Equation (155); see the traceability matrix for exact source ranges.
