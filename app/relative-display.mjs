// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {vectors} from './orbit-units.mjs';
import {angles} from './orbit-units.mjs';
import {getCwDisplay} from './cw-display.mjs';
import {getRelativeTrajectory} from './relative-trajectory.mjs';

export function createRelativeDisplay(C, OC, V, A, CWm, EX) {
        const MU = C.mu;
        const RE = C.re;
        const G0 = C.g0;
        const GEO_A = OC.LESSON.rGeo;
        const OMEGA_E = C.omegaE;
        const { D2R, R2D, TWO_PI, wrap360, wrap180, wrapPi } = A;
        const TINY = 1e-9;
        const ORBITS = OC.ORBIT_PRESETS;

        function meanMotion(a) { return canonical.circularMeanMotion(a,MU); }
        function period(a) { return TWO_PI / meanMotion(a); }

        // Classic degrees and UI phase conventions; canonical mapping uses radians.
        const K = canonical;
        const toRad = c => ({...c,i:c.i*D2R,raan:c.raan*D2R,argp:c.argp*D2R,nu:c.nu*D2R});
        const toDeg = c => ({...c,i:c.i*R2D,raan:wrap360(c.raan*R2D),argp:wrap360(c.argp*R2D),nu:wrap360(c.nu*R2D)});
        function rmoeFromCoes(targetCoe, chaseCoe) {
            const m=K.rmoeFromCoes(toRad(targetCoe),toRad(chaseCoe),MU);
            return {...m,M0:m.C<TINY?null:wrap360(m.M0*R2D),dM0:m.zmax<TINY?null:wrap360(m.dM0*R2D)};
        }
        function coesFromRmoe(targetCoe, rmoe) {
            const m={...rmoe,M0:rmoe.M0==null?(rmoe.C===0?null:0):rmoe.M0*D2R,dM0:rmoe.dM0==null?(rmoe.zmax===0?null:0):rmoe.dM0*D2R};
            return toDeg(K.coesFromRmoe(toRad(targetCoe),m));
        }
        const validEllipse = c=>[c.a,c.e,c.i,c.raan,c.argp,c.nu].every(Number.isFinite)&&c.a>0&&c.e>=0&&c.e<1&&c.i>=0&&c.i<=180;
        function coeDifference(targetCoe, chaseCoe) {
            // Unvalidated editor candidates must reach the UI's validation rather than throw here.
            if(!validEllipse(targetCoe)||!validEllipse(chaseCoe))return {da:chaseCoe.a-targetCoe.a,de:chaseCoe.e-targetCoe.e,di:chaseCoe.i-targetCoe.i,draan:wrap180(chaseCoe.raan-targetCoe.raan),dargp:wrap180(chaseCoe.argp-targetCoe.argp),dnu:wrap180(chaseCoe.nu-targetCoe.nu)};
            const d=K.coeDifference(toRad(targetCoe),toRad(chaseCoe));
            return {...d,di:d.di*R2D,draan:wrap180(d.draan*R2D),dargp:wrap180(d.dargp*R2D),dnu:wrap180(d.dnu*R2D)};
        }
        function coeFromDifference(targetCoe, diff) {
            // The editor constructs candidates BEFORE orbitProblem validates them. Retain the
            // unvalidated a/e and clamped inclination in that UI-only path, not in the portable API.
            const candidate={a:targetCoe.a+diff.da,e:targetCoe.e+diff.de,i:Math.min(180,Math.max(0,targetCoe.i+diff.di)),raan:wrap360(targetCoe.raan+diff.draan),argp:wrap360(targetCoe.argp+diff.dargp),nu:wrap360(targetCoe.nu+diff.dnu)};
            if(!validEllipse(targetCoe)||!validEllipse(candidate)||EX.orbitProblem(targetCoe)||EX.orbitProblem(candidate))return candidate;
            const d={...diff,di:(candidate.i-targetCoe.i)*D2R,draan:diff.draan*D2R,dargp:diff.dargp*D2R,dnu:diff.dnu*D2R};
            return toDeg(K.coeFromDifference(toRad(targetCoe),d));
        }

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
            ...CWm, ...EX,
            rmoeFromCoes, coesFromRmoe, coeDifference, coeFromDifference, fmt
        };
    }
export const getRelativeDisplay=perProfile(C=>createRelativeDisplay(C,modelInputs,vectors,angles,getCwDisplay(C),getRelativeTrajectory(C)));
