// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {getTimeDisplay} from './time-display.mjs';

export function createForceInputs(C, OC, T) {
        const D2R = Math.PI / 180;
        const FORCE_IDS = OC.FORCE_IDS;
        const NEEDS_TIME = ['j22', 'sun', 'moon', 'srp'];
        const G = OC.GRAVITY_FIELD, B = OC.THIRD_BODY;

        // Constants used when the caller's constants object does not give them. mu, re and J2 always
        // come from the caller (the site's OTC/WGS-84 setting).
        const DEFAULT_CONSTANTS = {
            J3: G.J3, J4: G.J4, C22: G.C22, S22: G.S22,
            omegaE: C.omegaE,
            muSun: B.muSun, muMoon: B.muMoon, AU: B.AU,
            P_SUN: OC.RADIATION.P_SUN
        };
        const DEFAULT_SPACECRAFT = { ...OC.SPACECRAFT };
        const { LOAD_TIME_MS, toMs, julianDate, gmst, sunPosition, moonPosition } = T;

        // Piecewise exponential mean atmosphere: [h0 km, rho0 kg/m^3, H km]. Same data as the
        // Perturbations lesson's figure. Density at altitude h km, kg/m^3.
        const DENSITY = OC.ATMOSPHERE.DENSITY;
        const K=canonical;
        const SOLAR=OC.ATMOSPHERE.SOLAR;
        const arr=v=>Array.isArray(v)?v:Array.from(v);
        const fromJD=jd=>(jd-OC.TIME.JD_UNIX_EPOCH)*OC.TIME.DAY_S*1000;
        function density(h){return K.atmosphericDensity(h,'mean')/SOLAR.mean;}
        function twoBody(r,mu){return K.centralAcceleration(arr(r),mu);}
        function j2Accel(r,mu,re,J2){return K.zonalAcceleration(arr(r),mu,re,J2,2);}
        function j34Accel(r,mu,re,J3,J4){return K.add(K.zonalAcceleration(arr(r),mu,re,J3,3),K.zonalAcceleration(arr(r),mu,re,J4,4));}
        function j22Accel(r,jd,mu,re,C22,S22){return K.sectoralAcceleration(arr(r),fromJD(jd),mu,re,C22,S22);}
        function dragAccel(r,v,re,omegaE,sc){return K.dragAcceleration(arr(r),arr(v),re,omegaE,sc);}
        function thirdBodyAccel(r,s,muBody){return K.thirdBodyAcceleration(arr(r),arr(s),muBody);}
        function inShadow(r,sun,re){return K.inCylindricalShadow(arr(r),arr(sun),re);}
        function srpAccel(r,sun,re,P_SUN,AU,sc){return K.radiationAcceleration(arr(r),arr(sun),re,P_SUN,AU,sc);}

        /* ------------------------------------------------------------------ */
        /* Combined                                                           */
        /* ------------------------------------------------------------------ */
        // forces: { j2, j34, j22, drag, sun, moon, srp } (missing = off). Returns accel(r, v, jd).
        function makeAcceleration(forces = {}, constants = {}, spacecraft = {}) {
            for (const id of Object.keys(forces)) {
                if (!FORCE_IDS.includes(id)) throw new Error(`Unknown force "${id}". Choices: ${FORCE_IDS.join(', ')}`);
            }
            const on = Object.fromEntries(FORCE_IDS.map((id) => [id, !!forces[id]]));
            const C = { ...DEFAULT_CONSTANTS, ...constants };
            if (C.J22 !== undefined && C.LON22 !== undefined && constants.C22 === undefined) {
                C.C22 = C.J22 * Math.cos(2 * C.LON22 * D2R);           // J22 and its longitude given instead
                C.S22 = C.J22 * Math.sin(2 * C.LON22 * D2R);
            }
            const sc = { ...DEFAULT_SPACECRAFT, ...spacecraft };
            if (!(C.mu > 0)) throw new Error('constants.mu is required');
            const needRe = on.j2 || on.j34 || on.j22 || on.drag || on.srp || on.moon;
            if (needRe && !(C.re > 0)) throw new Error('constants.re is required for the forces that are on');
            if (on.j2 && !(C.J2 > 0)) throw new Error('constants.J2 is required for J2');
            if (on.drag && !(sc.solar in SOLAR)) throw new Error(`spacecraft.solar must be one of ${Object.keys(SOLAR).join(', ')}`);
            if ((on.drag || on.srp) && !(sc.areaToMass > 0)) throw new Error('spacecraft.areaToMass must be positive');

            const evaluate=K.createAcceleration({mu:C.mu,earth:C,forces:on,spacecraft:sc});
            return (r,v,jd)=>evaluate(arr(r),arr(v),fromJD(jd));
        }

        const needsTime = (forces = {}) => NEEDS_TIME.some((id) => !!forces[id]);

        return {
            FORCE_IDS, NEEDS_TIME, LOAD_TIME_MS, DEFAULT_CONSTANTS, DEFAULT_SPACECRAFT, DENSITY, density, SOLAR,
            toMs, julianDate, gmst, sunPosition, moonPosition,
            twoBody, j2Accel, j34Accel, j22Accel, dragAccel, thirdBodyAccel, inShadow, srpAccel,
            makeAcceleration, needsTime
        };
    }
export const getForceInputs=perProfile(C=>createForceInputs(C,modelInputs,getTimeDisplay(C)));
