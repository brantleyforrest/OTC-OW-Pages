import * as math from '../../math/index.mjs';
import {createCwDisplay} from '../../app/cw-display.mjs';
import {angles} from '../../app/orbit-units.mjs';
// test-2-practice-math.js
// Relative Frame Problems' own math, written as the course teaches it: relative motion with CW, RMOEs, the element-difference method and the names of the motions.
// It joins TestReviewMath (study/practice-common.js), built from the OTC Constants whatever the
// site's settings say, and uses canonical scientific functions and retains documented course-specific conventions.
// No DOM. Load after study/practice-common.js.
(function (global) {
    'use strict';

    const TRM = global.TestReviewMath;
    if (!TRM) throw new Error('test-2-practice-math.js: load study/practice-common.js first');

    /* Relative motion: CW, RMOEs, element differences (Test 2) ------------------------------------ */
    TRM.define('rpo', ['vec', 'kepler'], function (C, OC, V, K) {
        const MU = C.mu;
        const RE = C.re;
        const G0 = C.g0;
        const GEO_A = OC.LESSON.rGeo;
        const OMEGA_E = C.omegaE;
        const D2R = Math.PI / 180;
        const R2D = 180 / Math.PI;
        const TWO_PI = 2 * Math.PI;
        const TINY = 1e-9;

        const ORBITS = OC.ORBIT_PRESETS;

        function meanMotion(a) { return math.circularMeanMotion(a,MU); }
        function period(a) { return math.ellipsePeriod(a,MU); }
        function wrap360(deg) {
            const w = ((deg % 360) + 360) % 360;
            return w === 360 ? 0 : w;
        }
        function wrap180(deg) {
            const w = wrap360(deg);
            return w > 180 ? w - 360 : w;
        }
        function wrapPi(rad) {
            let w = rad % TWO_PI;
            if (w > Math.PI) w -= TWO_PI;
            if (w <= -Math.PI) w += TWO_PI;
            return w;
        }

        // ---------- vectors ----------
        const { dot, cross, norm, unit, sub } = V;

        // Equations (97–119, 126–127): use the same canonical CW/modal implementation
        // as the explorer. The display boundary preserves course degrees, labels,
        // singular-targeting policy and typed position buffers. No live settings are read.
        const {rmoeFromState,stateFromRmoe,nmcLoop,rmoeAt,driftRate,boundaryTable,
            timeToAngle,cwPropagate,stm,transferVelocity,applyBurn,rule,
            classifyMotion,sampleTrajectory}=createCwDisplay(C,OC,angles);

        // ---------- orbits (exact model) ----------
        function keplerE(M, e) { return K.solve(wrapPi(M), e); }

        function meanFromTrue(nuDeg, e) {
            // Equation (120), convert the course's degrees to radians; preserve the signed revolution.
            const m=math.ellipticMeanFromTrue(nuDeg*D2R,e);
            return nuDeg>=0&&m<0?m+TWO_PI:nuDeg<0&&m>0?m-TWO_PI:m;
        }

        function trueFromMean(M, e) {
            // Equation (121): solve Kepler, then return a principal degree angle.
            return wrap360(math.ellipticTrueFromEccentric(keplerE(M,e),e)*R2D);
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
            // Equations (46–48): p-based canonical conic state, ECI km and km/s.
            return math.stateFromElements({p:coe.a*(1-coe.e*coe.e),e:coe.e,
                i:coe.i*D2R,raan:coe.raan*D2R,argp:coe.argp*D2R,nu:coe.nu*D2R},MU);
        }

        // The conic through an ECI state: semi-latus rectum p, eccentricity e, perifocal unit
        // vectors P (toward perigee, or along r for a circle) and Q, and the true anomaly nu0 (rad)
        // of r. null when the state does not define an orbit.
        function conicFromRv(r, v) {
            // Equations (38–42): canonical invariants; circular drawing chooses R as P.
            if(norm(r)===0)return null;
            const q=math.orbitalInvariants(Array.from(r),Array.from(v),MU);
            if(q.planeUnresolved)return null;
            const P=q.e>1e-9?unit(q.eVec):unit(r),Q=cross(unit(q.h),P);
            return {p:q.p,e:q.e,P,Q,nu0:Math.atan2(dot(r,Q),dot(r,P))};
        }

        // The RIC axes at time t, as ECI unit vectors, with the target's state and the frame's turn rate.
        function ricBasis(targetCoe, t) {
            const rv=coesToRv(t?coeAt(targetCoe,t):targetCoe);
            // Equations (34–35): two-body reference has no out-of-plane acceleration.
            const {Q,omega}=math.ricFrame(rv.r,rv.v,[0,0,0]);
            const [R,I,C]=Q;
            return {R,I,C,r:rv.r,v:rv.v,omega:omega[2]};
        }

        function ricToEci(rho, basis) {
            // Equation (32): position components transformed through the inverse rotation.
            return math.matVec(math.transpose([basis.R,basis.I,basis.C]),Array.from(rho).slice(0,3));
        }

        // Chase's ECI state from its RIC state: r = rT + rho, v = vT + omega x rho + rho dot,
        // with the frame turning at basis.omega about C.
        function chaseRvFromRic(state, basis) {
            // Equation (37): include rotating-frame velocity before translating to ECI.
            const q=math.inertialState(Array.from(state).slice(0,3),Array.from(state).slice(3,6),
                [basis.R,basis.I,basis.C],[0,0,basis.omega]);
            return {r:math.add(basis.r,q.r),v:math.add(basis.v,q.v)};
        }

        // Linear mapping from element differences to RMOEs (the method the course teaches).
        function rmoeFromCoes(targetCoe, chaseCoe) {
            // Equations (122–123): course near-circular map; no nonlinear equivalence claimed.
            const m=math.rmoeFromCoes(toRad(targetCoe),toRad(chaseCoe),MU);
            return {...m,M0:m.C<TINY?null:wrap360(m.M0*R2D),dM0:m.zmax<TINY?null:wrap360(m.dM0*R2D)};
        }

        const toRad=c=>({...c,i:c.i*D2R,raan:c.raan*D2R,argp:c.argp*D2R,nu:c.nu*D2R});
        const toDeg=c=>({...c,i:c.i*R2D,raan:wrap360(c.raan*R2D),argp:wrap360(c.argp*R2D),nu:wrap360(c.nu*R2D)});

        // The inverse of rmoeFromCoes: chase's elements for a circular target and a set of RMOEs, so
        // that rmoeFromCoes(target, coesFromRmoe(target, rmoe)) gives the same RMOEs back. An
        // undefined M0 or dM0 (null) is taken as 0.
        function coesFromRmoe(targetCoe, rmoe) {
            // Equations (124–125): inverse course map, only supported nearby elliptic orbits.
            const m={...rmoe,M0:rmoe.M0==null?(rmoe.C===0?null:0):rmoe.M0*D2R,
                dM0:rmoe.dM0==null?(rmoe.zmax===0?null:0):rmoe.dM0*D2R};
            return toDeg(math.coesFromRmoe(toRad(targetCoe),m));
        }

        // Exact relative position and its rate in the RIC frame at time t.
        function relativeState(targetCoe, chaseCoe, t) {
            const basis=ricBasis(targetCoe,t),c=coesToRv(t?coeAt(chaseCoe,t):chaseCoe);
            const dr=sub(c.r,basis.r),dv=sub(c.v,basis.v);
            // Equation (36): velocity relative to rotating two-body RIC axes.
            const q=math.rotatingState(dr,dv,[basis.R,basis.I,basis.C],[0,0,basis.omega]);
            return {rho:q.r,rhoDot:q.v,range:norm(dr),basis,rT:basis.r,rC:c.r};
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

        function coeDifference(targetCoe, chaseCoe) {
            // Equation (128), signed angular differences; display in degrees.
            const valid=c=>[c.a,c.e,c.i,c.raan,c.argp,c.nu].every(Number.isFinite)&&c.a>0&&c.e>=0&&c.e<1&&c.i>=0&&c.i<=180;
            // The editor may supply an unvalidated candidate; only compare its raw fields.
            if(!valid(targetCoe)||!valid(chaseCoe))return {da:chaseCoe.a-targetCoe.a,de:chaseCoe.e-targetCoe.e,di:chaseCoe.i-targetCoe.i,draan:wrap180(chaseCoe.raan-targetCoe.raan),dargp:wrap180(chaseCoe.argp-targetCoe.argp),dnu:wrap180(chaseCoe.nu-targetCoe.nu)};
            const d=math.coeDifference(toRad(targetCoe),toRad(chaseCoe));
            return {...d,di:d.di*R2D,draan:wrap180(d.draan*R2D),dargp:wrap180(d.dargp*R2D),dnu:wrap180(d.dnu*R2D)};
        }

        function coeFromDifference(targetCoe, diff) {
            return {
                a: targetCoe.a + diff.da,
                e: targetCoe.e + diff.de,
                i: Math.min(180, Math.max(0, targetCoe.i + diff.di)),
                raan: wrap360(targetCoe.raan + diff.draan),
                argp: wrap360(targetCoe.argp + diff.dargp),
                nu: wrap360(targetCoe.nu + diff.dnu)
            };
        }

        // ---------- description, sampling, plans ----------
        // toFixed of a tiny negative number gives '-0.000'; show it as '0.000'.
        const noNegZero = (text) => Number(text) === 0 ? text.replace('-', '') : text;
        const fmt = {
            km(v) {
                if (v === null || v === undefined || !isFinite(v)) return 'undefined';
                const m = Math.abs(v);
                return noNegZero(v.toFixed(m < 100 ? 3 : m < 1000 ? 2 : 1));
            },
            ms(vKmPerSec) {
                if (vKmPerSec === null || vKmPerSec === undefined || !isFinite(vKmPerSec)) return 'undefined';
                const v = vKmPerSec * 1000;
                return noNegZero(v.toFixed(Math.abs(v) < 10 ? 4 : 3));
            },
            deg(v) {
                if (v === null || v === undefined || !isFinite(v)) return 'undefined';
                return noNegZero(v.toFixed(1));
            },
            signed(v, digits) {
                if (v === null || v === undefined || !isFinite(v)) return 'undefined';
                const text = Math.abs(v).toFixed(digits);
                if (Number(text) === 0) return text;
                return (v < 0 ? '−' : '+') + text;
            }
        };

        return {
            MU, RE, G0, GEO_A, OMEGA_E, D2R, R2D, ORBITS,
            meanMotion, period, wrap360, wrap180,
            rmoeFromState, stateFromRmoe, rmoeAt, nmcLoop, driftRate, boundaryTable, timeToAngle,
            cwPropagate, stm, transferVelocity, applyBurn, rule,
            keplerE, meanFromTrue, trueFromMean, coeAt, orbitProblem, coesToRv, conicFromRv, ricBasis, ricToEci, chaseRvFromRic,
            rmoeFromCoes, coesFromRmoe, relativeState, sampleRelative, coeDifference, coeFromDifference,
            classifyMotion, sampleTrajectory, fmt
        };
    });
})(typeof window !== 'undefined' ? window : globalThis);
