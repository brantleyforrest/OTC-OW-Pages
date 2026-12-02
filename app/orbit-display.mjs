// Application-specific composition: explicit profile, display units, and/or trajectory policy.
// Scientific equations are imported from math/index.mjs; no global mathematical namespace.
import * as canonical from '../math/index.mjs';
import {modelInputs} from './model-inputs.mjs';
import {perProfile} from './profile-cache.mjs';
import {vectors} from './orbit-units.mjs';

export function createOrbitDisplay(C, OC, V) {
        const MU = C.mu;
        const D2R = Math.PI / 180, R2D = 180 / Math.PI, TWO_PI = 2 * Math.PI;
        const K=canonical;
        const CIRCULAR_E = 1e-10, EQUATORIAL_SIN_I = 1e-10;
        const wrap360=K.wrap360;
        function rvFromElements(el) {
            const p=Number.isFinite(el.a)?el.a*(1-el.e*el.e):el.p;
            return K.stateFromElements({p,e:el.e,i:el.i*D2R,raan:el.raan*D2R,argp:el.argp*D2R,nu:el.nu*D2R},MU);
        }
        function elementsFromRv(r,v,ref) {
            const q=K.elementsFromState(Array.from(r),Array.from(v),MU,{circularTol:CIRCULAR_E,equatorialTol:EQUATORIAL_SIN_I});
            if(!q.canonical)throw new RangeError('Radial state: orbital plane and angles undefined');
            const c=q.displayCanonical;
            const el={a:q.a===null?Infinity:q.a,e:q.e,i:q.i*R2D,raan:wrap360(c.raan*R2D),argp:wrap360(c.argp*R2D),nu:wrap360(c.nu*R2D),p:q.p,h:q.H,energy:q.energy,
                kind:q.kind+(q.equatorial?' equatorial':' inclined'),undefinedAngles:{raan:q.equatorial,argp:q.circular||q.equatorial,nu:q.circular}};
            if(ref)keepReferenceAngles(el,ref);
            return el;
        }

        // Puts a reference set's raan and argp in place of undefined ones; nu moves by the same amount,
        // so the position is unchanged. Circular inclined keeps u = argp + nu. An equatorial orbit keeps
        // its longitudes, measured in the direction of motion: s raan + argp (+ nu), where s is +1 for a
        // prograde orbit and -1 for a retrograde one (i = 180 deg turns the raan the other way).
        function keepReferenceAngles(el, ref) {
            const s = el.i > 90 ? -1 : 1;
            const sum = s * el.raan + el.argp + el.nu;
            // (An elliptical equatorial orbit also has argp undefined, so test nu for circular.)
            if (el.undefinedAngles.raan && el.undefinedAngles.nu) {
                // Circular equatorial: only the true longitude is defined.
                el.raan = wrap360(ref.raan); el.argp = wrap360(ref.argp);
                el.nu = wrap360(sum - s * el.raan - el.argp);
            } else if (el.undefinedAngles.raan) {
                // Elliptical equatorial: only the longitude of periapsis is defined.
                const lonPeri = s * el.raan + el.argp;
                el.raan = wrap360(ref.raan);
                el.argp = wrap360(lonPeri - s * el.raan);
            } else if (el.undefinedAngles.argp) {
                // Circular inclined: only the argument of latitude is defined.
                const u = el.argp + el.nu;
                el.argp = wrap360(ref.argp);
                el.nu = wrap360(u - el.argp);
            }
            return el;
        }

        // Where r sits on a given (drawn) orbit: its angle in that orbit's plane from that orbit's
        // perigee (deg, 0 to 360). For a satellite on the orbit this is its true anomaly; for one that
        // forces have moved a little off it, it stays steady where the osculating true anomaly of a
        // nearly circular orbit would jump about.
        function angleOnOrbit(r, el) {
            const Q=K.pqwToEciMatrix(el.raan*D2R,el.i*D2R,el.argp*D2R);
            const local=K.matVec(K.transpose(Q),Array.from(r));
            return wrap360(Math.atan2(local[1],local[0])*R2D);
        }

        return { CIRCULAR_E, EQUATORIAL_SIN_I, rvFromElements, elementsFromRv, keepReferenceAngles, angleOnOrbit };
    }
export const getOrbitDisplay=perProfile(C=>createOrbitDisplay(C,modelInputs,vectors));
