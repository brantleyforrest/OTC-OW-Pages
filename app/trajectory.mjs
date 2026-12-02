// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {vectors} from './orbit-units.mjs';
import {getTwoBodyDisplay} from './two-body-display.mjs';
import {getOrbitDisplay} from './orbit-display.mjs';
import {getCowellService} from './cowell-service.mjs';
import {getForceInputs} from './force-inputs.mjs';

export function createTrajectory(C, OC, V, KP, EL, CW, FO) {
        const MU = C.mu, TWO_PI = 2 * Math.PI;
        const { dot, norm } = V;
        const SAMPLES_PER_ORBIT = 192;
        // The settings, kept current without copying them on every call.
        let model = OC.Settings.get();
        OC.Settings.onChange((s) => { model = s; });
        const startMs = () => (model.startMs === null ? FO.LOAD_TIME_MS : model.startMs);

        function satellite(r, v, t = 0, props = null) {
            return { r: [r[0], r[1], r[2]], v: [v[0], v[1], v[2]], t, props };
        }
        function fromElements(el, t = 0, props = null) {
            const { r, v } = EL.rvFromElements(el);
            return satellite(r, v, t, props);
        }

        // Two-body motion from (r0, v0) over dt seconds (math/propagation/kepler.mjs).
        const kepler = KP.kepler;

        /* Cowell, with cached samples */
        const grids = new WeakMap();
        function cowellOptions(sat) {
            // RK4 has fixed steps: 2,000 per orbit keeps it within 1 mm of Kepler over a LEO orbit.
            return { constants: C, forces: model.forces, spacecraft: sat.props || model.spacecraft, solver: model.solver, stepsPerOrbit: 2000, minRadius: model.forces.drag ? C.re : 0 };
        }
        // The time to the next sample: a share of the local time scale 2 pi sqrt(r^3 / mu), so samples
        // crowd together near perigee, where the motion bends fastest (one period / SAMPLES_PER_ORBIT
        // on a circle).
        const sampleStep = (r) => canonical.ellipsePeriod(norm(r),MU) / SAMPLES_PER_ORBIT;
        function gridFor(sat) {
            const opts = cowellOptions(sat);
            const key = JSON.stringify([model.forces, model.solver, startMs(), opts.spacecraft, sat.r, sat.v, sat.t]);
            let g = grids.get(sat);
            if (g && g.key === key) return g;
            const epoch0 = startMs() + sat.t * 1000;
            const f = CW.makeDerivative(C, model.forces, opts.spacecraft, epoch0);
            const node = (tt, r, v, a) => {
                if(a)return {t:tt,r,v,a};
                const d = f(tt, [r[0], r[1], r[2], v[0], v[1], v[2]]);
                return { t: tt, r, v, a: [d[3], d[4], d[5]] };
            };
            const first = node(0, sat.r.slice(), sat.v.slice());
            g = { key, opts, epoch0, node, step: CW.makeStepper(opts), h: sampleStep(sat.r), forward: [first], backward: [first], failed: { 1: null, [-1]: null } };
            grids.set(sat, g);
            return g;
        }
        // Extends the samples in one direction until they pass the time span |dt|.
        function extend(g, list, span, dir) {
            while (Math.abs(list[list.length - 1].t) < span && !g.failed[dir]) {
                if(list.length>=20000){g.failed[dir]={t:list.at(-1).t,message:"Directional sample budget exhausted"};break;}
                const last = list[list.length - 1];
                const h = sampleStep(last.r);
                try {
                    const res = g.step(last.r,last.v,dir*h,g.epoch0+last.t*1000);
                    list.push(g.node(last.t + dir * h, res.r, res.v,res.a));
                } catch (err) {
                    // A refined radius stop has its own actual accepted state, not the requested time.
                    const x=err.lastState;
                    if(x&&x.t!==0)list.push(g.node(last.t+x.t,x.r,x.v));
                    g.failed[dir] = { t: list.at(-1).t, through:last.t+dir*h, message: err.message };
                }
            }
        }
        // Quintic Hermite between two samples: matches r, v and the acceleration at both ends. v is
        // the derivative of the same curve, so r and v stay consistent.
        function hermite(n0, n1, tt) {
            const {r,v}=canonical.quinticHermite(n0,n1,tt);
            return {r,v};
        }
        function cowell(sat, dt) {
            const g = gridFor(sat);
            if (Math.abs(dt) <= g.h) {
                try {
                    return g.step(sat.r,sat.v,dt,g.epoch0);
                } catch (err) { /* fall through to the samples, which hold the last good state */ }
            }
            const dir = dt >= 0 ? 1 : -1;
            const list = dir > 0 ? g.forward : g.backward;
            const span = Math.abs(dt);
            extend(g, list, span, dir);
            if (Math.abs(list[list.length - 1].t) < span) {
                // Past the last good sample (the integration failed): the satellite stays there.
                const last = list[list.length - 1];
                // Retry only to the requested time. A failed speculative longer arc does not
                // prove that this shorter query fails (e.g. trial-stage surface rejection).
                try{if(g.failed[dir]?.through!==undefined&&dir*(dt-g.failed[dir].through)<=0)return g.step(last.r,last.v,dt-last.t,g.epoch0+last.t*1000); }
                catch(err){const x=err.lastState;if(x)return {r:x.r,v:x.v,stopped:{t:last.t+x.t,message:err.message}};}
                return { r: last.r.slice(), v: last.v.slice(), stopped: g.failed[dir] };
            }
            const [lo,hi]=canonical.sampleBracket(list,dt,dir);
            if(lo===hi)return {r:list[lo].r.slice(),v:list[lo].v.slice()};
            if(g.opts.minRadius>0&&!canonical.exteriorHermiteSegment(list[lo],list[hi],g.opts.minRadius)){
                const n=list[lo];try{return g.step(n.r,n.v,dt-n.t,g.epoch0+n.t*1000);}
                catch(err){const x=err.lastState;return {r:x?.r??n.r.slice(),v:x?.v??n.v.slice(),stopped:{t:n.t+(x?.t??0),message:err.message}};}
            }
            return hermite(list[lo],list[hi],dt);
        }

        // The propagator the settings choose: 'kepler' or 'cowell'.
        const propagatorName = () => model.propagator;
        // Physical acceleration at the actual state time, not the interpolation derivative.
        function accelerationAt(sat) {
            if (model.propagator !== 'cowell') return FO.twoBody(sat.r, MU);
            const f = CW.makeDerivative(C, model.forces, sat.props || model.spacecraft, startMs()+sat.t*1000);
            return f(0,[...sat.r,...sat.v]).slice(3);
        }

        // The satellite at time t (seconds after the page's start time).
        function stateAt(sat, t) {
            const dt = t - sat.t;
            const s = model.propagator === 'cowell' ? cowell(sat, dt) : kepler(sat.r, sat.v, dt);
            const out = satellite(s.r, s.v, s.stopped ? sat.t + s.stopped.t : t, sat.props);
            if (s.stopped) { out.stopped = { ...s.stopped, t: out.t }; out.requestedTime = t; }
            return out;
        }
        // The satellite at each time, oldest first.
        const trajectory = (sat, times) => Array.from(times, (t) => stateAt(sat, t));

        // Keeps a page's satellite in step with its sliders. sat(el) rebuilds r and v only when the
        // slider elements change; move(el, dt) moves the satellite on by dt seconds and returns the
        // elements read back from r and v (keeping the sliders' angles where an angle is undefined),
        // so the page can show them. Missing i, raan and argp count as 0 (an orbit drawn in a plane).
        function tracker() {
            let key = '', sat = null;
            const full = (el) => ({ i: 0, raan: 0, argp: 0, ...el });
            const keyOf = (el) => [el.a, el.e, el.i, el.raan, el.argp, el.nu].join();
            return {
                sat(el) {
                    const f = full(el), k = keyOf(f);
                    if (k !== key) { sat = fromElements(f, sat ? sat.t : 0); key = k; }
                    return sat;
                },
                move(el, dt) {
                    const f = full(el);
                    const s = this.sat(f);
                    sat = stateAt(s, s.t + dt);
                    const back = EL.elementsFromRv(sat.r, sat.v, f);
                    // The page's true anomaly: where the satellite sits on the slider orbit (the same
                    // as the osculating value for two-body motion).
                    back.nu = EL.angleOnOrbit(sat.r, f);
                    key = keyOf({ ...f, nu: back.nu });
                    return back;
                },
                // Speed, radius and the other readouts every page shows, from r and v.
                readout(el) {
                    const s = this.sat(el);
                    return { r: norm(s.r), v: norm(s.v), sat: s, elements: EL.elementsFromRv(s.r, s.v, full(el)) };
                }
            };
        }

        return { accelerationAt, SAMPLES_PER_ORBIT, satellite, fromElements, kepler, stateAt, trajectory, tracker, propagatorName, startMs };
    }
export const getTrajectory=perProfile(C=>createTrajectory(C,modelInputs,vectors,getTwoBodyDisplay(C),getOrbitDisplay(C),getCowellService(C),getForceInputs(C)));
