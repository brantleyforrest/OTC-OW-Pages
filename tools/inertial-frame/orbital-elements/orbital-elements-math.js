// Tool-local mathematical composition. Reusable scientific relationships are implemented
// in the canonical math library (see MATHEMATICS.md and its equation-to-source references).
// Inputs use the selected profile; preserve the tool’s displayed degrees, km, km/s and seconds.
// The model owns no DOM or rendering; the controller calls its exported functions.
import * as API from '../../../math/index.mjs';
import {modelInputs} from '../../../app/model-inputs.mjs';
import {perProfile} from '../../../app/profile-cache.mjs';
import {anomalies} from '../../../app/orbit-units.mjs';

export function createCoeModel(C, OC, K){
    const R_E = C.re;             // km
    const MU = C.mu;              // km^3/s^2
    const OMEGA_E = C.omegaE;     // rad/s, Earth's rotation
    const D2R = Math.PI / 180;
    const R2D = 180 / Math.PI;
    const TWO_PI = 2 * Math.PI;

    const periodOf = (a) => API.ellipsePeriod(a,MU);
    const isEquatorial = (el) => el.i < 0.05 || el.i > 179.95;
    const isCircular = (el) => el.e < 1e-4;

    // Unit vectors in ECI: P toward perigee, Q in the plane 90 deg ahead of P,
    // W along the angular momentum, and n toward the ascending node.
    function orbitBasis(el){
        const b=API.perifocalBasis(el.raan*D2R,el.i*D2R,el.argp*D2R);
        return Object.fromEntries(Object.entries(b).map(([k,v])=>[k,{x:v[0],y:v[1],z:v[2]}]));
    }

    // r = p / (1 + e cos nu), km
    const radiusAt = (el, nuDeg) => API.ellipseRadius(el.a,el.e,nuDeg*D2R);

    // u P + v Q
    const inPlane=(basis,u,v)=>{const {P,Q}=basis,[x,y,z]=API.inPlaneVector([P.x,P.y,P.z],[Q.x,Q.y,Q.z],u,v);return {x,y,z};};

    // ECI position (km) at true anomaly nu (deg).
    function positionAt(el, basis, nuDeg) {
        const r = radiusAt(el, nuDeg), nu = nuDeg * D2R;
        const [x,y]=API.planarPosition(r,nu);return inPlane(basis,x,y);
    }

    // ECI velocity (km/s): v = sqrt(mu/p) [-sin nu P + (e + cos nu) Q].
    function velocityAt(el,basis,nuDeg){
        const v=API.conicVelocity(API.ellipseGeometry(el.a,el.e).p,el.e,nuDeg*D2R,MU);
        return inPlane(basis,v[0],v[1]);
    }

    // Everything the readouts show for one element set.
    function orbitState(el) {
        const { a, e, nu } = el;
        const basis = orbitBasis(el);
        const r = radiusAt(el, nu);
        return {
            r,
            hp: API.ellipseGeometry(a,e).rp - R_E,
            ha: API.ellipseGeometry(a,e).ra - R_E,
            speed: API.ellipticalSpeed(r,a,MU),   // vis-viva
            period: periodOf(a),
            rVec: positionAt(el, basis, nu),
            vVec: velocityAt(el, basis, nu),
            // The north component of h classifies the motion.
            direction: basis.W.z > 1e-6 ? 'Prograde' : basis.W.z < -1e-6 ? 'Retrograde' : 'Polar'
        };
    }
    return { R_E, MU, OMEGA_E, D2R, R2D, TWO_PI, periodOf, isEquatorial, isCircular, orbitBasis, radiusAt, inPlane, positionAt, velocityAt, orbitState };
}
export const getCoeModel=perProfile(C=>createCoeModel(C,modelInputs,anomalies));

