// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {vectors} from './orbit-units.mjs';
import {angles} from './orbit-units.mjs';
import {anomalies} from './orbit-units.mjs';
import {getTrajectory} from './trajectory.mjs';

export function createRelativeTrajectory(C, OC, V, A, K, PR) {
        const MU = C.mu;
        const RE = C.re;
        const { D2R, R2D, wrap360, wrapPi } = A;
        const { dot, cross, norm, unit, sub } = V;
        const meanMotion = (a) => canonical.circularMeanMotion(a,MU);

        // ---------- orbits (exact model) ----------
        function keplerE(M, e) { return K.solve(wrapPi(M), e); }

        function meanFromTrue(nuDeg,e) {
            const m=canonical.ellipticMeanFromTrue(nuDeg*D2R,e);
            // Preserve positive/negative one-revolution legacy phase for the editor.
            return nuDeg>=0&&m<0?m+2*Math.PI:nuDeg<0&&m>0?m-2*Math.PI:m;
        }
        function trueFromMean(M,e) {
            return wrap360(canonical.ellipticTrueFromEccentric(keplerE(M,e),e)*R2D);
        }

        // The same orbit t seconds later. Always computed from the elements, never stepped.
        function coeAt(coe, t) {
            const M = meanFromTrue(coe.nu, coe.e) + meanMotion(coe.a) * t;
            return { a: coe.a, e: coe.e, i: coe.i, raan: coe.raan, argp: coe.argp, nu: trueFromMean(M, coe.e) };
        }

        function orbitProblem(coe) {
            if (!(coe.a > 0)) return 'a';
            if (!(coe.e >= 0 && coe.e < 0.95)) return 'e';
            if (coe.a * (1 - coe.e) < RE + 100) return 'perigee';
            return null;
        }

        function coesToRv(coe) {
            return canonical.stateFromElements({p:coe.a*(1-coe.e*coe.e),e:coe.e,i:coe.i*D2R,raan:coe.raan*D2R,argp:coe.argp*D2R,nu:coe.nu*D2R},MU);
        }

        // The conic through an ECI state: semi-latus rectum p, eccentricity e, perifocal unit
        // vectors P (toward perigee, or along r for a circle) and Q, and the true anomaly nu0 (rad)
        // of r. null when the state does not define an orbit.
        function conicFromRv(r, v) {
            if(norm(r)===0)return null;
            const q=canonical.orbitalInvariants(Array.from(r),Array.from(v),MU);
            if(q.planeUnresolved)return null;
            const P=q.e>1e-9?unit(q.eVec):unit(r),Q=cross(unit(q.h),P);
            return {p:q.p,e:q.e,P,Q,nu0:Math.atan2(dot(r,Q),dot(r,P))};
        }

        // The RIC axes at time t, as ECI unit vectors, with the target's state and the frame's turn rate.
        // Each spacecraft is stored as r and v (application trajectory service), built once from its elements and
        // rebuilt only when they change; its state at time t is propagated from there.
        const stored = new WeakMap();
        function rvAt(coe, t) {
            const key = [coe.a, coe.e, coe.i, coe.raan, coe.argp, coe.nu].join();
            let entry = stored.get(coe);
            if (!entry || entry.key !== key) {
                entry = { key, sat: PR.fromElements(coe) };
                stored.set(coe, entry);
            }
            return PR.stateAt(entry.sat, t);
        }

        // CW assumes the target flies an unperturbed two-body orbit, so with the CW RIC model the
        // target's frame ignores the Cowell forces; with the exact model it follows the propagator.
        let ricModelName = OC.Settings.get().ricModel;
        OC.Settings.onChange((s) => { ricModelName = s.ricModel; });
        function ricBasis(targetCoe, t) {
            if (ricModelName === 'exact') { const s = rvAt(targetCoe, t); return basisFromRv({ ...s, a: PR.accelerationAt(s) }); }
            const s = rvAt(targetCoe, 0);
            return basisFromRv(t ? PR.kepler(s.r, s.v, t) : s);
        }
        // The target's RIC axes from its r and v: R along r, C along h, I = C x R; omega = |h| / r^2.
        function basisFromRv(rv) {
            const K=canonical,r=Array.from(rv.r),v=Array.from(rv.v),a=rv.a?Array.from(rv.a):[0,0,0];
            const {Q,omega}=K.ricFrame(r,v,a),[R,I,C]=Q;
            const omegaR=rv.a&&Math.abs(dot(a,C))>32*Number.EPSILON*norm(a)?omega[0]:0;
            return {R,I,C,r,v,omega:omega[2],...(omegaR?{omegaR}:{})};
        }

        /* Exact relative motion and the two RIC axis types ---------------------------------------- */
        // Rectilinear RIC: the straight-line offset along the target's R, I, C axes (the default).
        // Curvilinear RIC: x is the difference in radius, y the arc along the target's orbit
        // (r_t times the angle around), z the arc out of the plane (r_t times the angle). For a few
        // km at GEO the two agree to centimetres; they part as the separation grows.
        // States are [x, y, z, xdot, ydot, zdot], rates seen from the rotating RIC axes; rt and rtDot
        // are the target's radius and its rate of change.
        function curvilinearFromRect(s, rt, rtDot) {
            return canonical.curvilinearFromRect(Array.from(s),rt,rtDot);
        }
        function rectFromCurvilinear(c,rt,rtDot){return canonical.rectFromCurvilinear(Array.from(c),rt,rtDot);}
        // Rectilinear relative state of chase from target, both as { r, v } at the same moment.
        function relativeFromRv(T, Cs) {
            const basis = basisFromRv(T);
            const K=canonical,dr=sub(Cs.r,T.r),dv=sub(Cs.v,T.v);
            const q=K.rotatingState(dr,dv,[basis.R,basis.I,basis.C],[basis.omegaR||0,0,basis.omega]);
            return {rho:q.r,rhoDot:q.v,basis,range:norm(dr)};
        }
        // The exact model: both spacecraft propagated on their own (application trajectory service, with the
        // settings' propagator), subtracted, and turned into the target's RIC axes of the given type.
        // rect always holds the rectilinear state, for drawing in ECI.
        function relativeStateSats(targetSat, chaseSat, t, axes = 'rectilinear') {
            const T = PR.stateAt(targetSat, t), Cs = PR.stateAt(chaseSat, t);
            if (T.t !== Cs.t || T.stopped || Cs.stopped) throw new Error('Relative motion: requested simultaneous state unavailable');
            const rel = relativeFromRv({ ...T, a: PR.accelerationAt(T) }, Cs);
            const rect = [...rel.rho, ...rel.rhoDot];
            let shown = rect;
            if (axes === 'curvilinear') {
                const rt = norm(T.r);
                shown = curvilinearFromRect(rect, rt, dot(T.r, T.v) / rt);
            }
            return {
                rho: shown.slice(0, 3), rhoDot: shown.slice(3), rect: { rho: rel.rho, rhoDot: rel.rhoDot },
                basis: rel.basis, range: rel.range, rT: T.r, rC: Cs.r, chase: Cs, target: T
            };
        }
        // Samples of relativeStateSats from t0 to t1: the path in the chosen axes, and the
        // rectilinear path for the ECI view.
        function sampleRelativeSats(targetSat, chaseSat, t0, t1, count, axes = 'rectilinear') {
            const path = new Float64Array(count * 3), rect = new Float64Array(count * 3);
            for (let k = 0; k < count; k++) {
                const tt = count > 1 ? t0 + (t1 - t0) * k / (count - 1) : t0;
                const s = relativeStateSats(targetSat, chaseSat, tt, axes);
                for (let a = 0; a < 3; a++) { path[3 * k + a] = s.rho[a]; rect[3 * k + a] = s.rect.rho[a]; }
            }
            return { path, rect };
        }
        // The chase as a stored satellite, from a relative state in the target's RIC axes at time t.
        function chaseSatFromRic(state, targetSat, t, axes = 'rectilinear') {
            const T = PR.stateAt(targetSat, t);
            let rect = state;
            if (axes === 'curvilinear') {
                const rt = norm(T.r);
                rect = rectFromCurvilinear(state, rt, dot(T.r, T.v) / rt);
            }
            if (T.stopped) throw new Error('Target propagation stopped before burn epoch');
            const rv = chaseRvFromRic(rect, basisFromRv({ ...T, a: PR.accelerationAt(T) }));
            return PR.satellite(rv.r, rv.v, t);
        }
        // The target as a stored satellite, from its elements.
        const targetSat = (coe) => rvAt(coe, 0);

        function ricToEci(rho, basis) {
            return canonical.matVec(canonical.transpose([basis.R,basis.I,basis.C]),Array.from(rho).slice(0,3));
        }

        // Chase's ECI state from its RIC state: r = rT + rho, v = vT + omega x rho + rho dot,
        // with the frame turning at basis.omega about C.
        function chaseRvFromRic(state, basis) {
            const K=canonical,q=K.inertialState(Array.from(state).slice(0,3),Array.from(state).slice(3,6),[basis.R,basis.I,basis.C],[basis.omegaR||0,0,basis.omega]);
            return {r:K.add(basis.r,q.r),v:K.add(basis.v,q.v)};
        }

        // Exact relative position and its rate in the RIC frame at time t.
        function relativeState(targetCoe, chaseCoe, t) {
            const T = rvAt(targetCoe, t), c = rvAt(chaseCoe, t);
            if (T.t !== c.t || T.stopped || c.stopped) throw new Error('Relative motion: requested simultaneous state unavailable');
            const rel = relativeFromRv({ ...T, a: PR.accelerationAt(T) }, c);
            return { rho: rel.rho, rhoDot: rel.rhoDot, range: rel.range, basis: rel.basis, rT: T.r, rC: c.r };
        }

        function sampleRelative(targetCoe, chaseCoe, t0, t1, count) {
            const out = new Float64Array(count * 3);
            for (let k = 0; k < count; k++) {
                const t = count > 1 ? t0 + (t1 - t0) * k / (count - 1) : t0;
                const rho = relativeState(targetCoe, chaseCoe, t).rho;
                out[3 * k] = rho[0]; out[3 * k + 1] = rho[1]; out[3 * k + 2] = rho[2];
            }
            return out;
        }

        return {
            keplerE, meanFromTrue, trueFromMean, coeAt, orbitProblem, coesToRv, rvAt, conicFromRv, ricBasis, ricToEci, chaseRvFromRic,
            basisFromRv, curvilinearFromRect, rectFromCurvilinear, relativeFromRv, relativeStateSats, sampleRelativeSats,
            chaseSatFromRic, targetSat, relativeState, sampleRelative
        };
    }
export const getRelativeTrajectory=perProfile(C=>createRelativeTrajectory(C,modelInputs,vectors,angles,anomalies,getTrajectory(C)));
