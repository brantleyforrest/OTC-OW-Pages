// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {vectors} from '../../../app/orbit-units.mjs';
import {getTwoBodyDisplay} from '../../../app/two-body-display.mjs';
import {getTrajectory} from '../../../app/trajectory.mjs';

export function createRendezvousModel(C, OC, V, KP, PR){
    const MU = C.mu;              // Earth gravitational parameter (km^3/s^2)
    const R_EARTH = C.re;         // Earth equatorial radius (km)
    const MIN_ALT = OC.LIMITS.minSafeAltitude;   // Minimum safe altitude (km)
    const D2R = Math.PI / 180;
    const R2D = 180 / Math.PI;

    // Angle wrapping helpers
    function wrap2Pi(rad) {
        let val = rad % (2 * Math.PI);
        if (val < 0) val += 2 * Math.PI;
        return val;
    }

    function wrap360(deg) {
        let val = deg % 360;
        if (val < 0) val += 360;
        return val;
    }

    function formatHms(seconds) {
        const total = Math.max(0, Math.round(seconds));
        const d = Math.floor(total / 86400);
        const rem = total % 86400;
        const h = Math.floor(rem / 3600);
        const m = Math.floor((rem % 3600) / 60);
        const s = rem % 60;
        const hms = `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        if (d > 0) {
            return `${d} d ${hms}`;
        }
        return hms;
    }

    const { dot, norm, cross, scale, add, sub } = V;

    // Position on a circular or inclined orbit given argument of latitude u
    function orbitPoint(R,incRad,raanRad,uRad){return API.circularOrbitGeometry(R,incRad,raanRad,uRad).r;}

    // Tangent velocity vector on a circular orbit
    function orbitVelocity(R,incRad,raanRad,uRad,mu){return API.scale(API.circularOrbitGeometry(R,incRad,raanRad,uRad).direction,API.circularSpeed(R,mu));}

    // Universal-variable Kepler propagation (math/propagation/kepler.js).
    const propagate = KP.universal;

    // State of both chase and target at physical time t
    // With the Cowell propagator (tool pages only), both spacecraft are stored as r and v at the
    // start and flown by the application trajectory service; each burn before arrival adds its planned Δv to the
    // chase's velocity. The plan itself stays the two-body one, so the chase can miss the target.
    const flownPlans = new WeakMap();
    function cowellOn() {
        return PR.propagatorName() === 'cowell';
    }
    function flown(model) {
        let f = flownPlans.get(model);
        const settingsKey = JSON.stringify(OC.Settings.get());
        if (f && f.settingsKey === settingsKey) return f;
        const P = PR;
        const mu = model.constants ? model.constants.MU : MU;
        const tg = model.target, ch = model.chase;
        const target = P.satellite(orbitPoint(tg.R, tg.inc, tg.raan, tg.theta0), orbitVelocity(tg.R, tg.inc, tg.raan, tg.theta0, mu), 0);
        let chase = P.satellite(orbitPoint(ch.R, ch.inc, ch.raan, ch.theta0), orbitVelocity(ch.R, ch.inc, ch.raan, ch.theta0, mu), 0);
        const legs = [{ t: -Infinity, sat: chase }];
        for (const ev of model.events || []) {
            if (ev.t > model.arrival) break;
            const before = P.stateAt(chase, ev.t);
            if (before.stopped) throw new Error('Rendezvous coast stopped before burn');
            chase = P.satellite(before.r, before.v.map((x, k) => x + ev.dv[k]), ev.t);
            legs.push({ t: ev.t, sat: chase });
        }
        const atArrival = P.stateAt(chase, model.arrival);
        const targetThen = P.stateAt(target, model.arrival);
        if (atArrival.stopped || targetThen.stopped) throw new Error('Rendezvous arrival unavailable');
        const miss = Math.hypot(...atArrival.r.map((x, k) => x - targetThen.r[k]));
        f = { target, legs, miss, settingsKey };
        flownPlans.set(model, f);
        return f;
    }
    // How far the chase passes from the target at the planned arrival time (km), flown with the
    // Cowell propagator; null with Kepler, where the plan is exact.
    function missAtArrival(model) {
        if (!cowellOn() || !model || !Number.isFinite(model.arrival)) return null;
        return flown(model).miss;
    }

    function stateAt(model, t) {
        if (cowellOn() && Number.isFinite(model.arrival)) {
            const f = flown(model);
            const target = PR.stateAt(f.target, t);
            // Preserve the achieved chase state; planned arrival is not proof of rendezvous.
            let leg = f.legs[0];
            for (const l of f.legs) if (l.t <= t) leg = l;
            const chase = PR.stateAt(leg.sat, t);
            return { chase: { r: chase.r, v: chase.v }, target: { r: target.r, v: target.v } };
        }
        const mu = model.constants ? model.constants.MU : MU;

        // Target is in circular orbit
        const target = model.target;
        const theta_t = target.theta0 + target.n * t;
        const r_target = orbitPoint(target.R, target.inc, target.raan, theta_t);
        const v_target = orbitVelocity(target.R, target.inc, target.raan, theta_t, mu);

        // Chase
        let r_chase, v_chase;
        if (!model.events || model.events.length === 0 || t < model.events[0].t) {
            // Chase is on starting circular orbit
            const chase = model.chase;
            const theta_c = chase.theta0 + chase.n * t;
            r_chase = orbitPoint(chase.R, chase.inc, chase.raan, theta_c);
            v_chase = orbitVelocity(chase.R, chase.inc, chase.raan, theta_c, mu);
        } else {
            // Find latest burn at or before t
            let currentBurn = model.events[0];
            for (let i = 1; i < model.events.length; i++) {
                if (model.events[i].t <= t) {
                    currentBurn = model.events[i];
                } else {
                    break;
                }
            }
            const dt = t - currentBurn.t;
            const prop = propagate(currentBurn.r, currentBurn.vAfter, dt, mu);
            r_chase = prop.r;
            v_chase = prop.v;
        }

        return {
            chase: { r: r_chase, v: v_chase },
            target: { r: r_target, v: v_target }
        };
    }


    /* ------------------------------------------------------------------ */
    /* 5.2 Coplanar Solver                                                */
    /* ------------------------------------------------------------------ */
    function solveCoplanar({ Rchase, Rtarget, phi0, mu = MU, rEarth = R_EARTH }) {
        const warnings = [];
        const phi0_deg = wrap360(phi0);
        const phi0_rad = phi0_deg * D2R;

        if (Math.abs(Rchase - Rtarget) <= 50) {
            warnings.push('same-orbit');
        }

        const h=API.hohmannTransfer(Rchase,Rtarget,mu);
        // Preserve phase/wait arithmetic: nearly equal radii can magnify roundoff in the
        // difference of mean motions over a very long synodic wait.
        const n_chase=API.circularMeanMotion(Rchase,mu),n_target=API.circularMeanMotion(Rtarget,mu);
        const a_transfer=h.a,Period_transfer=2*h.time,TOF=h.time;
        const V_chase=h.v1,V_target=h.v2,V_tx1=h.vt1,V_tx2=h.vt2;
        const dv1=h.dv1,dv2=h.dv2,dv_total=h.totalDv;
        const q=API.circularRendezvousTiming(Rchase,Rtarget,phi0_rad,mu);
        const omega_drift=q.rate,T_syn=q.synodicPeriod,nu_travel=q.targetTravel,nu_travel_deg=nu_travel*R2D;
        const phi_desired=q.desired,phi_desired_deg=phi_desired*R2D,lead_angle_deg=360-phi_desired_deg;
        const raw_WT=q.rawWait??0,WT=q.wait??0,k_val=q.k;

        const TOF_total = WT + TOF;

        // Spacecraft coordinate orientations
        // Chase starts at theta = 0, target at -phi0
        const theta_c0 = 0;
        const theta_t0 = -phi0_rad;

        // At departure (t = WT):
        const theta_c_dep = theta_c0 + n_chase * WT;
        const r_burn1 = API.planarPosition(Rchase,theta_c_dep);
        const v_before1 = API.scale(API.circularOrbitGeometry(1,0,0,theta_c_dep).direction,V_chase);
        const v_after1 = API.scale(API.circularOrbitGeometry(1,0,0,theta_c_dep).direction,V_tx1);
        const dv1_vec = sub(v_after1, v_before1);

        // At arrival (t = WT + TOF):
        const theta_arr = theta_c_dep + Math.PI;
        const r_burn2 = API.planarPosition(Rtarget,theta_arr);
        const v_before2 = API.scale(API.circularOrbitGeometry(1,0,0,theta_arr).direction,V_tx2);
        const v_after2 = API.scale(API.circularOrbitGeometry(1,0,0,theta_arr).direction,V_target);
        const dv2_vec = sub(v_after2, v_before2);

        const events = [
            {
                t: WT,
                r: r_burn1,
                vBefore: v_before1,
                vAfter: v_after1,
                dv: dv1_vec,
                dv_mag: Math.abs(dv1),
                dv_signed: dv1,
                label: 'Burn 1'
            },
            {
                t: TOF_total,
                r: r_burn2,
                vBefore: v_before2,
                vAfter: v_after2,
                dv: dv2_vec,
                dv_mag: Math.abs(dv2),
                dv_signed: dv2,
                label: 'Burn 2'
            }
        ];

        return {
            mode: 'coplanar',
            constants: { MU: mu, R_EARTH: rEarth, MIN_ALT },
            Rchase,
            Rtarget,
            phi0: phi0_deg,
            phi0_rad,
            n_chase,
            n_target,
            omega_drift,
            T_syn,
            a_transfer,
            Period_transfer,
            TOF,
            V_chase,
            V_target,
            V_tx1,
            V_tx2,
            dv1,
            dv2,
            dv_total,
            nu_travel,
            nu_travel_deg,
            phi_desired,
            phi_desired_deg,
            lead_angle_deg,
            WT,
            raw_WT,
            k_val,
            TOF_total,
            arrival: TOF_total,
            target: { R: Rtarget, inc: 0, raan: 0, theta0: theta_t0, n: n_target },
            chase: { R: Rchase, inc: 0, raan: 0, theta0: theta_c0, n: n_chase },
            events,
            status: { ok: warnings.length === 0, warnings }
        };
    }

    /* ------------------------------------------------------------------ */
    /* 5.3 Co-Orbital Solver                                              */
    /* ------------------------------------------------------------------ */
    function solveCoOrbital({ Rchase, phi0, k = 1, mu = MU, rEarth = R_EARTH }) {
        const warnings = [];
        const phi0_deg = wrap360(phi0);
        const phi0_rad = phi0_deg * D2R;

        // Golden Rule of Phasing:
        // phi is measured from TARGET to CHASE in direction of motion.
        // Rule of thumb: if phi0 > 180, use negative angle (phi0 - 360).
        // At exactly 180, treated as ahead (nu_travel = 360 + 180/k).
        const isBehind = phi0_deg > 180;
        const phi_eff_deg = isBehind ? phi0_deg - 360 : phi0_deg;

        if (phi0_deg === 0) {
            warnings.push('no-phasing-needed');
        }

        const K=API;
        const n_target=K.circularMeanMotion(Rchase,mu),T_target=2*Math.PI/n_target;
        // The lesson displays infeasible Earth-intersecting plans with warnings, so only
        // use the point-mass minimum radius here; the Earth-clearance warning follows below.
        const plan=K.coorbitalPhasing(Rchase,phi0_rad,k,mu);
        if(plan.status!=='planned')throw new RangeError(`Phasing: ${plan.status}`);
        const Period_phasing=plan.period,TOF_rendezvous=plan.time,a_phasing=plan.a;
        const nu_travel=Period_phasing*n_target,nu_travel_deg=nu_travel*R2D;
        const V_chase=API.circularSpeed(Rchase,mu),V_phasing=V_chase+plan.dv1;
        const dv1=plan.dv1,dv2=plan.dv2,dv_total=plan.totalDv;

        // RZ-13: Perigee / Apogee check
        let r_p, r_a;
        if (isBehind) {
            // Lower phasing orbit, burn point is apogee
            r_a = Rchase;
            r_p = 2 * a_phasing - Rchase;
        } else {
            // Higher phasing orbit, burn point is perigee
            r_p = Rchase;
            r_a = 2 * a_phasing - Rchase;
        }
        const h_p = r_p - rEarth;
        const h_a = r_a - rEarth;

        if (r_p <= rEarth) {
            warnings.push('phasing-hits-earth');
        } else if (r_p <= rEarth + MIN_ALT) {
            warnings.push('perigee-low');
        }

        // Vectors & Events
        const theta_c0 = 0;
        const theta_t0 = -phi0_rad;

        // Burn 1 is at t = 0 at theta = 0
        const r_burn1 = [Rchase, 0, 0];
        const v_before1 = [0, V_chase, 0];
        const v_after1 = [0, V_phasing, 0];
        const dv1_vec = sub(v_after1, v_before1);

        // Burn 2 is at t = TOF_rendezvous at theta = 0
        const r_burn2 = [Rchase, 0, 0];
        const v_before2 = [0, V_phasing, 0];
        const v_after2 = [0, V_chase, 0];
        const dv2_vec = sub(v_after2, v_before2);

        const events = [
            {
                t: 0,
                r: r_burn1,
                vBefore: v_before1,
                vAfter: v_after1,
                dv: dv1_vec,
                dv_mag: Math.abs(dv1),
                dv_signed: dv1,
                label: 'Burn 1'
            },
            {
                t: TOF_rendezvous,
                r: r_burn2,
                vBefore: v_before2,
                vAfter: v_after2,
                dv: dv2_vec,
                dv_mag: Math.abs(dv2),
                dv_signed: dv2,
                label: 'Burn 2'
            }
        ];

        return {
            mode: 'coorbital',
            constants: { MU: mu, R_EARTH: rEarth, MIN_ALT },
            Rchase,
            Rtarget: Rchase,
            phi0: phi0_deg,
            phi0_rad,
            phi_eff_deg,
            isBehind,
            k,
            n_target,
            T_target,
            nu_travel,
            nu_travel_deg,
            Period_phasing,
            TOF_rendezvous,
            a_phasing,
            V_chase,
            V_phasing,
            dv1,
            dv2,
            dv_total,
            r_p,
            r_a,
            h_p,
            h_a,
            arrival: TOF_rendezvous,
            target: { R: Rchase, inc: 0, raan: 0, theta0: theta_t0, n: n_target },
            chase: { R: Rchase, inc: 0, raan: 0, theta0: theta_c0, n: n_target },
            events,
            status: { ok: warnings.length === 0, warnings }
        };
    }

    return {
        constants: { MU, R_EARTH, MIN_ALT },
        solveCoplanar, solveCoOrbital, propagate, stateAt, missAtArrival,
        wrap2Pi, wrap360, formatHms
    };
}
export const getRendezvousModel=perProfile(C=>createRendezvousModel(C,modelInputs,vectors,getTwoBodyDisplay(C),getTrajectory(C)));

export function createRendezvousPlanModel(C, OC, RM){
    const MU = C.mu;
    const R_EARTH = C.re;
    const MIN_ALT = OC.LIMITS.minSafeAltitude;
    const R2D = 180 / Math.PI;

    // Example geometry and ordinary inputs both use the selected engineering profile.
    function solveRendezvous(mode, vals) {
        const mu = MU;
        const rEarth = R_EARTH;
        if (mode === 'coplanar') return RM.solveCoplanar({ ...vals, mu, rEarth });
        if (mode === 'coorbital') return RM.solveCoOrbital({ ...vals, mu, rEarth });
        return null;
    }
    return { MU, R_EARTH, MIN_ALT, R2D, solveRendezvous };
}
export const getRendezvousPlanModel=perProfile(C=>createRendezvousPlanModel(C,modelInputs,getRendezvousModel(C)));

export function createRendezvousGeometryModel(C, OC){
    const D2R = Math.PI / 180;
    const R2D = 180 / Math.PI;
    const TWO_PI = 2 * Math.PI;

    const circularPeriod = (r, mu) => API.ellipsePeriod(r,mu);
    const conicRadius = (a, e, nu) => API.ellipseRadius(a,e,nu);
    const pointAtAngle=(r,angle)=>{const [x,y]=API.planarPosition(r,angle);return {x,y};};

    // Coplanar: the chase waits WT on its circle, then departs.
    const departureAngle = (m) => m.n_chase * m.WT;
    const targetAngleAtDeparture = (m) => -m.phi0_rad + m.n_target * m.WT;

    // Coplanar Hohmann transfer, `sweep` rad past the departure point. Departure is perigee
    // when raising and apogee when lowering.
    function transferPoint(m, sweep) {
        const Rc = m.Rchase, Rt = m.Rtarget;
        const e = Math.abs(Rc - Rt) / (Rc + Rt);
        const nuDep = Rc <= Rt ? 0 : Math.PI;
        return pointAtAngle(conicRadius(m.a_transfer, e, nuDep + sweep), departureAngle(m) + sweep);
    }

    // Co-orbital phasing orbit at angle theta from the burn point, which is its apogee when
    // the chase is behind and its perigee when it is ahead.
    function phasingPoint(m, theta) {
        const e = Math.abs(m.a_phasing - m.Rchase) / m.a_phasing;
        return pointAtAngle(conicRadius(m.a_phasing, e, m.isBehind ? theta + Math.PI : theta), theta);
    }
    return { D2R, R2D, TWO_PI, circularPeriod, conicRadius, pointAtAngle, departureAngle, targetAngleAtDeparture, transferPoint, phasingPoint };
}
export const getRendezvousGeometryModel=perProfile(C=>createRendezvousGeometryModel(C,modelInputs));


// Mathematical relationships used by this tool (MATHEMATICS.md, stable equation IDs):
// MAN-008: Equation (138); see the traceability matrix for exact source ranges.
// MAN-009: Equation (139); see the traceability matrix for exact source ranges.
// MAN-010: Equation (140); see the traceability matrix for exact source ranges.
// MAN-011: Equation (141); see the traceability matrix for exact source ranges.
// MAN-012: Equation (142); see the traceability matrix for exact source ranges.
